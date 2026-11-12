/** Pure helpers extracted from MediaPlayer.tsx (ARCH-complexity-renderer-src-components-MediaPlayer-tsx). */
import { AB_HELP, formatClock } from '../../../shared/player'

/** Playlist total time: sum of known lengths ('' when none is known yet). */
export function playlistTotal(durations: (number | null | undefined)[]): string {
  const known = durations.filter((d): d is number => typeof d === 'number' && Number.isFinite(d) && d > 0)
  return known.length ? formatClock(known.reduce((a, b) => a + b, 0)) : ''
}

/** Kind label for queue/info rows. */
export function kindName(k: string): string {
  if (k === 'image') return 'Picture'
  if (k === 'gif') return 'GIF'
  if (k === 'audio') return 'Audio'
  return 'Video'
}

export type AbRepeatDecision = { type: 'noop' } | { type: 'off' } | { type: 'note'; text: string } | { type: 'on' }

/** Pure A–B repeat toggle decision (side effects stay in the action handler). */
export function abRepeatDecision(opts: {
  timed: boolean
  abOn: boolean
  markA: number | null
  markB: number | null
  abValid: boolean
}): AbRepeatDecision {
  if (!opts.timed) return { type: 'noop' }
  if (opts.abOn) return { type: 'off' }
  if (opts.markA === null) return { type: 'note', text: AB_HELP }
  if (!opts.abValid) {
    return {
      type: 'note',
      text:
        opts.markB === null
          ? 'The In mark is at the very end, so there is nothing to repeat. Mark an earlier In.'
          : 'The Out mark is at or before the In mark. Mark the Out again after the In, then switch A-B repeat on.'
    }
  }
  return { type: 'on' }
}

export type ClosePlayerDecision =
  | { type: 'exitFullscreen' }
  | { type: 'closeMenu' }
  | { type: 'closePick' }
  | { type: 'closeQueue' }
  | { type: 'exitCompare' }
  | { type: 'close' }

/** Esc / close cascade: fullscreen → menu → pick → queue (non-page) → compare → close. */
export function closePlayerDecision(opts: {
  fullscreen: boolean
  menuOpen: boolean
  pickOpen: boolean
  showQueue: boolean
  onPage: boolean
  comparing: boolean
}): ClosePlayerDecision {
  if (opts.fullscreen) return { type: 'exitFullscreen' }
  if (opts.menuOpen) return { type: 'closeMenu' }
  if (opts.pickOpen) return { type: 'closePick' }
  if (opts.showQueue && !opts.onPage) return { type: 'closeQueue' }
  if (opts.comparing) return { type: 'exitCompare' }
  return { type: 'close' }
}

/** Queue row subtitle: kind · size or extension. */
export function queueRowMeta(opts: {
  kind: string
  path: string
  width: number | null
  height: number | null
  protectedPath: boolean
}): string {
  const bits: string[] = [kindName(opts.kind)]
  if (opts.width !== null && opts.height !== null && opts.width > 0) bits.push(`${opts.width}×${opts.height}`)
  else if (!opts.protectedPath) {
    const ext = /\.([a-z0-9]{1,5})$/i.exec(opts.path)?.[1]?.toUpperCase()
    if (ext) bits.push(ext)
  }
  return bits.join(' · ')
}

/** Queue row duration cell text (variant layout shows – when unknown). */
export function queueRowDurationLabel(opts: {
  variant: boolean
  isCurrent: boolean
  currentDur: number
  stored: number | null | undefined
}): string | null {
  if (opts.variant) {
    const d = opts.isCurrent && opts.currentDur > 0 ? opts.currentDur : opts.stored
    return typeof d === 'number' && d > 0 ? formatClock(d) : '–'
  }
  if (opts.isCurrent && opts.currentDur > 0) return formatClock(opts.currentDur)
  return null
}
