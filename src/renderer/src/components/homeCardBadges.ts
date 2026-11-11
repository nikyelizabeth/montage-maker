/**
 * Home recent-card badge packing (FIX-home-card-badges-overlap-and-blank-preview).
 * One wrapping row shows at most maxVisible chips; the rest collapse into "+N" with a tooltip of full labels.
 */
export type HomeCardBadgeTone = 'ok' | 'warn' | 'info' | 'kind' | 'lock' | 'more'

export interface HomeCardBadge {
  id: string
  /** Short label shown on the chip (may be truncated in CSS). */
  label: string
  /** Full text for the tooltip (defaults to label). */
  title?: string
  tone: HomeCardBadgeTone
}

export interface PackedHomeCardBadges {
  visible: HomeCardBadge[]
  /** Badges not shown as their own chips (included in the "+N" tip). */
  overflow: HomeCardBadge[]
  moreLabel: string | null
  moreTitle: string | null
}

/** Keep the first `maxVisible` badges; remainder become "+N" with a newline tip of their labels. */
export function packHomeCardBadges(badges: readonly HomeCardBadge[], maxVisible = 2): PackedHomeCardBadges {
  const list = badges.filter((b) => b.label.trim().length > 0)
  if (list.length <= maxVisible) {
    return { visible: [...list], overflow: [], moreLabel: null, moreTitle: null }
  }
  const visible = list.slice(0, maxVisible)
  const overflow = list.slice(maxVisible)
  return {
    visible,
    overflow,
    moreLabel: `+${overflow.length}`,
    moreTitle: overflow.map((b) => b.title ?? b.label).join('\n')
  }
}
