import { formatTime, type Timeline } from '../../../shared/timeline'
import type { RenderSettings } from '../../../shared/types'

interface Props {
  timeline: Timeline
  settings: RenderSettings
  itemCount: number
}

export function Summary({ timeline, settings, itemCount }: Props): React.JSX.Element {
  const { mediaDuration, audioDuration, videoDuration, frames } = timeline
  const diff = audioDuration - mediaDuration
  let note: string | null = null
  if (audioDuration > 0 && itemCount > 0 && Math.abs(diff) > 0.5) {
    if (settings.lengthMode === 'media') {
      note =
        diff > 0
          ? `Music is ${formatTime(diff)} longer than the media, so it will be cut off where the video ends.`
          : `Media is ${formatTime(-diff)} longer than the music. ${settings.loopAudio ? 'Music will loop.' : 'The end will be silent.'}`
    } else if (settings.lengthMode === 'audio') {
      note = `Item lengths are scaled ×${(audioDuration / mediaDuration).toFixed(2)} to match the music.`
    }
  }

  return (
    <div className="panel summary">
      <div className="stats">
        <div>
          <label>Media</label>
          <strong>{formatTime(mediaDuration)}</strong>
        </div>
        <div>
          <label>Music</label>
          <strong>{formatTime(audioDuration)}</strong>
        </div>
        <div className="final">
          <label>Final video</label>
          <strong>{formatTime(videoDuration)}</strong>
        </div>
      </div>
      <div className="muted small">{frames.length} frames</div>
      {note && <div className="note">{note}</div>}
    </div>
  )
}
