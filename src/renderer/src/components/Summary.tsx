import { formatTime, type Timeline } from '../../../shared/timeline'
import type { RenderSettings } from '../../../shared/types'

interface Props {
  timeline: Timeline
  settings: RenderSettings
  itemCount: number
  /** Off when a surrounding section already lists the notes. */
  showNotes?: boolean
  /** Advanced: hide the Media / Music / Final video row (the values move to the Preview header tooltip). */
  compact?: boolean
}

/** Things about the current montage worth pointing out (music cut off, black panels...). */
export function montageNotes(timeline: Timeline, settings: RenderSettings, itemCount: number): string[] {
  const { audioDuration, videoDuration, lanes, unusedCount } = timeline
  // Against the final length, which includes title cards and edits.
  const diff = audioDuration - videoDuration
  const notes: string[] = []
  if (audioDuration > 0 && itemCount > 0 && Math.abs(diff) > 0.5) {
    if (settings.lengthMode === 'media') {
      notes.push(
        diff > 0
          ? `Music is ${formatTime(diff)} longer than the video, so it will be cut off where the video ends.`
          : `The video is ${formatTime(-diff)} longer than the music. ${settings.loopAudio ? 'Music will loop.' : 'The end will be silent.'}`
      )
    } else if (settings.lengthMode === 'audio') {
      notes.push('Every panel is stretched or shortened to end with the music.')
    }
  }
  if (unusedCount > 0) {
    notes.push(`${unusedCount} shared item${unusedCount === 1 ? '' : 's'} won't play because no panel is set to Auto.`)
  }
  const emptyPanels = lanes.filter((l) => l.mirrorOf === null && l.itemCount === 0).map((l) => `P${l.panel + 1}`)
  if (itemCount > 0 && emptyPanels.length) notes.push(`${emptyPanels.join(', ')} ha${emptyPanels.length === 1 ? 's' : 've'} no media and will be black.`)
  return notes
}

/** Notes that mean something will look wrong, as opposed to information. */
export function montageWarnings(timeline: Timeline, settings: RenderSettings, itemCount: number): string[] {
  return montageNotes(timeline, settings, itemCount).filter((n) => !n.startsWith('Every panel is stretched') && !n.endsWith('Music will loop.'))
}

export function Summary({ timeline, settings, itemCount, showNotes = true, compact = false }: Props): React.JSX.Element {
  const { mediaDuration, audioDuration, videoDuration, lanes } = timeline
  return (
    <div className="summary">
      {/* compact (Advanced): the three lengths live in the Preview header chip's tooltip, not in a footer row. */}
      <div className="stats" hidden={compact}>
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
      {lanes.length > 1 && (
        <div className="panel-lengths">
          {lanes.map((l) => (
            <span key={l.panel} className={l.mirrorOf !== null ? 'muted' : ''}>
              P{l.panel + 1} {l.mirrorOf !== null ? `= P${l.mirrorOf + 1}` : `${formatTime(l.passLength)} · ${l.itemCount}`}
            </span>
          ))}
        </div>
      )}
      {showNotes &&
        montageNotes(timeline, settings, itemCount).map((n) => (
          <div className="note" key={n}>
            {n}
          </div>
        ))}
    </div>
  )
}
