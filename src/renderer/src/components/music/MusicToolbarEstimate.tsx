import { useMemo } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { estimateMixdown } from '../../../../shared/music/mixEstimate'
import { timeRange } from '../ExportEstimate'
import { Button } from '../../ui'

/** Music studio bar chip: the estimated time of "Mix as audio file" (the music export), same look as the Video bar's chip. */
export function MusicToolbarEstimate({ music, short, onOpen }: { music: unknown; short: boolean; onOpen: () => void }): React.JSX.Element {
  const est = useMemo(() => {
    const read = readMusic(music)
    return estimateMixdown(read.status === 'ok' ? read.section : null)
  }, [music])
  const time = est ? timeRange(est.time) : '—'
  const label = short ? (est ? `~${time.replace(/^about /, '')}` : 'Est. —') : `Est. mix: ${time}`
  return (
    <span className="toolbar-estimate">
      <Button
        kind="ghost"
        className="estimate-btn"
        aria-describedby="toolbar-estimate-tip"
        aria-label={`${label}. Estimated mix time: ${est ? time : 'nothing to render yet'}. Open Mix as audio file`}
        data-testid="music-estimate"
        onClick={onOpen}
      >
        {label}
      </Button>
      <span id="toolbar-estimate-tip" role="tooltip" className="estimate-tip">
        {est ? (
          <>
            <strong>Mix time {time}</strong>
            <span>Rough estimate for the whole arrangement ({Math.round(est.seconds)} s of audio). Click to open Mix as audio file.</span>
          </>
        ) : (
          <span>No estimate: there is no audio to render yet</span>
        )}
      </span>
    </span>
  )
}
