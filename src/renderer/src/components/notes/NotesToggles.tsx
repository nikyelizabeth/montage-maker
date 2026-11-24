import { Button } from '../../ui/Button'
import { runCommand } from '../../store/commands'
import { useAdvancedMode } from '../../store/editorMode'
import { useNotesPanel } from '../../store/notesPanel'
import { notesLaneShown, useTimelineNotesView } from '../../store/timelineNotes'
import { useTrackNotesView } from '../../store/trackNotes'
import './trackNotes.css'

/** Shown in Advanced mode, or whenever the Notes panel is open; Quick mode keeps the single Notes button (board caption). */
export const notesTogglesShown = (advanced: boolean, panelOpen: boolean): boolean => advanced || panelOpen

/**
 * FIX-NOTES-timeline-review cp3: the "Notes lane · on" / "Badges · on" chips at the right of the Music / Music Video
 * arrangement toolbar (ProjectNotes.png sub-bar). Toggles only: each click runs the registered command (`notes.toggleLane`,
 * `notes.toggleBadges`), so Command Search, the menu and these chips share one implementation.
 */
export function NotesToggles({ noteCount }: { noteCount: number }): React.JSX.Element | null {
  const advanced = useAdvancedMode()
  const panel = useNotesPanel()
  const lane = useTimelineNotesView()
  const track = useTrackNotesView()
  if (!notesTogglesShown(advanced, panel.open)) return null
  const laneOn = notesLaneShown(lane.lane, noteCount)
  return (
    <div className="notes-toggles" role="group" aria-label="Notes display" data-testid="notes-toggles">
      <Button
        kind="ghost"
        className="notes-toggle"
        selected={laneOn}
        data-testid="notes-toggle-lane"
        title={laneOn ? 'Hide the NOTES lane above the tracks' : 'Show the NOTES lane above the tracks (its + adds a note at the playhead)'}
        onClick={() => void runCommand('notes.toggleLane')}
      >
        Notes lane · {laneOn ? 'on' : 'off'}
      </Button>
      <Button
        kind="ghost"
        className="notes-toggle"
        selected={track.badges}
        data-testid="notes-toggle-badges"
        title={track.badges ? 'Hide the open-note badges on track headers and mixer strips' : 'Show the open-note badges on track headers and mixer strips'}
        onClick={() => void runCommand('notes.toggleBadges')}
      >
        Badges · {track.badges ? 'on' : 'off'}
      </Button>
    </div>
  )
}
