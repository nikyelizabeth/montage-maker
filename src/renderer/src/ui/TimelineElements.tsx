import React from 'react'

/**
 * Shared timeline elements besides the playhead (board: TimelineElementsV1): loop range, In/Out flags, marker pin,
 * selected-clip trim handle with its bubble, and the hover scrub line. All positions are CSS lengths (`left`/`width`),
 * so Music, Video and Combined timelines place them the same way. Styles live in ui.css (tokens only).
 */

export interface LoopRangeProps {
  left: number | string
  width: number | string
  /** A disabled loop is drawn dimmed (dashed outline) but stays visible. */
  enabled?: boolean
  label?: string
  testId?: string
}

/** Shaded loop band with start/end brackets, drawn behind the playhead. */
export function LoopRange({ left, width, enabled = true, label = 'Loop', testId }: LoopRangeProps): React.JSX.Element {
  return (
    <div className={`tl-loop${enabled ? '' : ' off'}`} data-testid={testId} style={{ left, width }} role="img" aria-label={`${label} ${enabled ? 'on' : 'off'}`}>
      <span className="tl-loop-edge start" aria-hidden />
      <span className="tl-loop-edge end" aria-hidden />
      <span className="tl-loop-tag" aria-hidden>{label}</span>
    </div>
  )
}

export interface InOutFlagProps {
  kind: 'in' | 'out'
  left: number | string
  testId?: string
}

/** The In (opens right) or Out (opens left) export-range flag on the ruler. */
export function InOutFlag({ kind, left, testId }: InOutFlagProps): React.JSX.Element {
  return (
    <div className={`tl-flag ${kind}`} data-testid={testId} style={{ left }} role="img" aria-label={kind === 'in' ? 'In point' : 'Out point'}>
      <span className="tl-flag-label" aria-hidden>{kind === 'in' ? 'I' : 'O'}</span>
    </div>
  )
}

export interface MarkerPinProps {
  left: number | string
  label?: string
  selected?: boolean
  /** CSS colour for the chip and drop line (default: the warn token). */
  color?: string
  testId?: string
  onSelect?: () => void
}

/** A named marker: a pin on the ruler with an optional label; Enter/Space or click selects it. */
export function MarkerPin({ left, label, selected, color, testId, onSelect }: MarkerPinProps): React.JSX.Element {
  return (
    <div
      className={`tl-marker${selected ? ' selected' : ''}`}
      data-testid={testId}
      style={{ left, ...(color ? { ['--mk' as string]: color } : {}) }}
      role="button"
      tabIndex={0}
      aria-pressed={!!selected}
      aria-label={label ? `Marker ${label}` : 'Marker'}
      title={label}
      onClick={onSelect}
      onKeyDown={(e) => { if (onSelect && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect() } }}
    >
      <span className="tl-marker-pin" aria-hidden />
      {label && <span className="tl-marker-label" aria-hidden>{label}</span>}
    </div>
  )
}

/** Text for the trim bubble: the signed change as h:mm:ss.cc, e.g. `trim ↔ −0:00:00.50` (board: `trim ↔ +0:00:12`). */
export function trimBubbleText(newLen: number, oldLen: number): string {
  const d = newLen - oldLen
  const sign = d < 0 ? '−' : '+'
  const cs = Math.round(Math.abs(d) * 100)
  const p2 = (n: number): string => String(n).padStart(2, '0')
  const h = Math.floor(cs / 360000)
  const m = Math.floor((cs % 360000) / 6000)
  const s = Math.floor((cs % 6000) / 100)
  return `trim ↔ ${sign}${h}:${p2(m)}:${p2(s)}.${p2(cs % 100)}`
}

export interface TrimHandleProps {
  side: 'start' | 'end'
  /** Position of the clip edge (CSS length). */
  left: number | string
  dragging?: boolean
  /** Bubble text while dragging, see trimBubbleText. */
  bubble?: string
  testId?: string
  onTrimStart?: (e: React.PointerEvent<HTMLDivElement>) => void
}

/** Handle on the edge of the selected clip. Shows the bubble while dragging. */
export function TrimHandle({ side, left, dragging, bubble, testId, onTrimStart }: TrimHandleProps): React.JSX.Element {
  return (
    <div
      className={`tl-trim ${side}${dragging ? ' dragging' : ''}`}
      data-testid={testId}
      style={{ left }}
      onPointerDown={onTrimStart}
      role="separator"
      aria-orientation="vertical"
      aria-label={side === 'start' ? 'Trim clip start' : 'Trim clip end'}
    >
      <span className="tl-trim-grip" aria-hidden />
      {dragging && bubble && <div className="tl-trim-bubble" role="status">{bubble}</div>}
    </div>
  )
}

export interface HoverLineProps {
  /** Null hides the line. */
  left: number | string | null
  testId?: string
}

/** Thin hover scrub line that follows the pointer over the ruler/tracks; never intercepts the pointer. */
export function HoverLine({ left, testId }: HoverLineProps): React.JSX.Element | null {
  if (left === null) return null
  return <div className="tl-hover" data-testid={testId} style={{ left }} aria-hidden />
}
