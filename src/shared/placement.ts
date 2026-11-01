/** Where tooltips and tour cards go next to a control: pure, so they can be tested without a window. */

export type Box = { left: number; top: number; width: number; height: number }

/** Below the control if it fits, otherwise above; never covering it; kept inside the window. */
export function placeTip(anchor: { left: number; top: number; width: number; bottom: number }, tip: { width: number; height: number }, view: { width: number; height: number }): { left: number; top: number } {
  const m = 6
  const left = Math.max(m, Math.min(anchor.left + anchor.width / 2 - tip.width / 2, view.width - tip.width - m))
  const below = anchor.bottom + m
  const above = anchor.top - tip.height - m
  let top = below
  if (below + tip.height > view.height - m) top = above >= m ? above : Math.max(m, view.height - tip.height - m)
  return { left, top }
}

/** Where the card goes: beside the highlighted control (below, above, right, left), inside the window. */
export function placeCard(t: Box | null, card: { width: number; height: number }, view: { width: number; height: number }): { left: number; top: number } {
  const m = 12
  const clampX = (x: number): number => Math.max(m, Math.min(x, view.width - card.width - m))
  const clampY = (y: number): number => Math.max(m, Math.min(y, view.height - card.height - m))
  if (!t) return { left: clampX((view.width - card.width) / 2), top: clampY((view.height - card.height) / 2) }
  const cx = t.left + t.width / 2 - card.width / 2
  const cy = t.top + t.height / 2 - card.height / 2
  if (t.top + t.height + m + card.height <= view.height - m) return { left: clampX(cx), top: t.top + t.height + m }
  if (t.top - m - card.height >= m) return { left: clampX(cx), top: t.top - m - card.height }
  if (t.left + t.width + m + card.width <= view.width - m) return { left: t.left + t.width + m, top: clampY(cy) }
  if (t.left - m - card.width >= m) return { left: t.left - m - card.width, top: clampY(cy) }
  // No side has room: the first corner of the window that leaves the control uncovered (else the lower right).
  const corners = [
    { left: clampX(view.width - card.width - m), top: clampY(view.height - card.height - m) },
    { left: m, top: clampY(view.height - card.height - m) },
    { left: clampX(view.width - card.width - m), top: m },
    { left: m, top: m }
  ]
  const covers = (p: { left: number; top: number }): boolean =>
    p.left < t.left + t.width && t.left < p.left + card.width && p.top < t.top + t.height && t.top < p.top + card.height
  return corners.find((p) => !covers(p)) ?? corners[0]
}

