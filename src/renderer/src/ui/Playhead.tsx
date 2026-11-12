import React from 'react'

/**
 * The one playhead for every timeline (Music, Video, Combined, keyframe lanes, split/trim). A 2 px studio-accent line with a soft glow,
 * always the top layer, and a 14x16 flag on the ruler (18 px while dragging). Position is `left` (CSS length). Board: TimelineElementsV1.
 * With `onScrubStart` the head and a full-height hit strip (~10 px) are draggable: pointer drag reports the x offset (px) relative to
 * `trackRef`'s left edge. The outer `.ph` stays pointer-events:none so clips/trims next to the line keep working.
 */
export interface PlayheadProps {
  left: number | string
  /** Hide the flag (a line only), e.g. in a keyframe lane that sits under the main ruler. */
  noHead?: boolean
  dragging?: boolean
  /** Text for the drag bubble above the head (bar | beat | tick · time). */
  bubble?: string
  /** Snap tag shown with the mint snap line, e.g. `snap · beat`. */
  snapTag?: string
  testId?: string
  dataSample?: number
  onScrubStart?: (e: React.PointerEvent<HTMLDivElement>) => void
}

export function Playhead({ left, noHead, dragging, bubble, snapTag, testId, dataSample, onScrubStart }: PlayheadProps): React.JSX.Element {
  return (
    <div
      className={`ph${dragging ? ' dragging' : ''}${onScrubStart ? ' draggable' : ''}`}
      data-testid={testId}
      data-sample={dataSample}
      style={{ left }}
      title={onScrubStart ? 'Drag the line or flag to scrub · click the ruler to jump' : undefined}
    >
      {snapTag && <span className="ph-snap" aria-hidden />}
      {onScrubStart && (
        <div
          className="ph-hit"
          data-testid={testId ? `${testId}-hit` : 'ph-hit'}
          onPointerDown={onScrubStart}
          aria-hidden
        />
      )}
      {!noHead && <div className="ph-head" onPointerDown={onScrubStart} aria-hidden />}
      {dragging && bubble && <div className="ph-bubble" role="status">{bubble}{snapTag && <span className="ph-snaptag">{snapTag}</span>}</div>}
    </div>
  )
}
