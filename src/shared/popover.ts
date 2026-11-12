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
export function placePopover(
  anchor: Box,
  pop: { width: number; height: number },
  viewport: { width: number; height: number },
  align: 'left' | 'right' = 'left'
): PopoverPlacement {
  const vw = Math.max(0, viewport.width)
  const vh = Math.max(0, viewport.height)
  const below = vh - (anchor.top + anchor.height) - MARGIN
  const above = anchor.top - MARGIN
  const fitsBelow = pop.height <= below
  const side: 'below' | 'above' = fitsBelow || below >= above ? 'below' : 'above'
  const room = Math.max(Math.min(MIN_ROOM, vh - 2 * MARGIN), side === 'below' ? below : above)
  const h = Math.min(pop.height, room)
  const wanted = align === 'right' ? anchor.left + anchor.width - pop.width : anchor.left
  const left = Math.max(MARGIN, Math.min(wanted, vw - pop.width - MARGIN))
  const top = side === 'below' ? anchor.top + anchor.height : anchor.top - h
  return { left, top: Math.max(MARGIN, Math.min(top, vh - h - MARGIN)), maxHeight: room, side }
}

/** The intersection of `base` with every box in `clips` (empty boxes keep width/height 0 at the clamped position). */
export function clipRect(base: Box, clips: readonly Box[]): Box {
  let l = base.left, t = base.top, r = base.left + base.width, b = base.top + base.height
  for (const c of clips) {
    l = Math.max(l, c.left); t = Math.max(t, c.top)
    r = Math.min(r, c.left + c.width); b = Math.min(b, c.top + c.height)
  }
  return { left: l, top: t, width: Math.max(0, r - l), height: Math.max(0, b - t) }
}

/** True when the anchor (a zero-size point anchor too) is fully inside the visible area (1 px tolerance for sub-pixel layout). */
export function anchorInView(anchor: Box, area: Box): boolean {
  return anchor.left >= area.left - 1 && anchor.top >= area.top - 1 &&
    anchor.left + anchor.width <= area.left + area.width + 1 && anchor.top + anchor.height <= area.top + area.height + 1
}

export interface FlyoutPlacement {
  left: number
  top: number
  maxHeight: number
  side: 'right' | 'left'
}

/** A submenu beside its parent row: to the right, to the left when that does not fit, clamped inside the viewport. */
export function placeFlyout(row: Box, pop: { width: number; height: number }, viewport: { width: number; height: number }): FlyoutPlacement {
  const vw = Math.max(0, viewport.width)
  const vh = Math.max(0, viewport.height)
  const roomRight = vw - (row.left + row.width) - MARGIN
  const roomLeft = row.left - MARGIN
  const side: 'right' | 'left' = pop.width <= roomRight || roomRight >= roomLeft ? 'right' : 'left'
  const wanted = side === 'right' ? row.left + row.width : row.left - pop.width
  const left = Math.max(MARGIN, Math.min(wanted, vw - pop.width - MARGIN))
  const maxHeight = Math.max(0, vh - 2 * MARGIN)
  const h = Math.min(pop.height, maxHeight)
  // The first row of the submenu lines up with the parent row (the panel has 4 px of padding).
  const top = Math.max(MARGIN, Math.min(row.top - 4, vh - h - MARGIN))
  return { left, top, maxHeight, side }
}
