import React, { useRef } from 'react'
import { Playhead, usePlayheadScrub } from '../ui'
import { useCombinedAxis } from '../store/combinedAxis'
import { combinedLinkDuration, combinedLinkFps, scrubCombined, useCombinedPlayheadSeconds } from '../store/combinedPlayheadLink'
import { useTimelineView } from '../store/timelineView'
import { combinedLabelW } from '../../../shared/timelineView'

/**
 * The one playhead of the Combined Studio: a single shared <Playhead> spanning the video group and the song lanes.
 * x = headerW + time * pps - scrollX (the shared axis from combinedAxis); both groups use the same label width, so it
 * lines up with the video clips and the music clips. Scrubbing it moves the video and the music (combinedPlayheadLink).
 */
export function CombinedPlayhead(): React.JSX.Element | null {
  const axis = useCombinedAxis()
  const t = useCombinedPlayheadSeconds()
  const labelW = combinedLabelW(useTimelineView().labelW)
  const frame = useRef<HTMLDivElement>(null)
  const pps = axis.pps ?? 0
  const scrub = usePlayheadScrub({
    trackRef: frame,
    pps: pps || 1,
    duration: combinedLinkDuration(),
    bpm: 120,
    scrollLeft: axis.scrollX - labelW,
    stepSeconds: 1 / combinedLinkFps(),
    onSeek: scrubCombined,
    getTime: () => t
  })
  if (!axis.active || axis.pps === null) return null
  const x = labelW + t * pps - axis.scrollX
  const visible = x >= labelW - 1
  return (
    <div ref={frame} className="combined-ph-frame" aria-hidden={false}>
      <div className="combined-ph-clip" style={{ left: labelW }}>
        {visible && (
          <Playhead left={x - labelW} testId="combined-playhead" dragging={scrub.dragging} bubble={scrub.bubble} snapTag={scrub.snapTag} onScrubStart={scrub.onScrubStart} />
        )}
      </div>
    </div>
  )
}
