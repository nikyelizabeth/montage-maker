/**
 * Shared help definitions: tooltip preferences; topics live in helpTopics.ts, tours in tours.ts,
 * first-use tips in firstUseTips.ts, screen cards in screenHelp.ts (UQ-5).
 */

export interface TooltipPrefs {
  /** Hover/focus tooltips; info buttons and the Help panel work either way. */
  show: boolean
  /** Wait before showing, in milliseconds. */
  delayMs: number
}

export const TOOLTIP_DELAYS = [
  { ms: 200, label: 'Short (0.2 s)' },
  { ms: 500, label: 'Normal (0.5 s)' },
  { ms: 1000, label: 'Long (1 s)' },
  { ms: 2000, label: 'Very long (2 s)' }
] as const
export const DEFAULT_TOOLTIPS: TooltipPrefs = { show: true, delayMs: 500 }

/** Saved tooltip preferences, checked (delays snap to the offered ones). */
export function cleanTooltips(v: unknown): TooltipPrefs | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Partial<TooltipPrefs>
  if (typeof o.delayMs !== 'number' || !Number.isFinite(o.delayMs)) return undefined
  const delayMs = TOOLTIP_DELAYS.reduce((best, d) => (Math.abs(d.ms - o.delayMs!) < Math.abs(best - o.delayMs!) ? d.ms : best), DEFAULT_TOOLTIPS.delayMs as number)
  return { show: o.show !== false, delayMs }
}
