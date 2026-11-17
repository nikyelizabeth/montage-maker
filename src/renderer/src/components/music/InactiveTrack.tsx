/**
 * Inactive tracks (1.6.14). Labs-gated Inspector control: one switch for the selected track, and a bulk button for the
 * strips picked in the mixer. Each action is one undo step. Does not touch the audio thread.
 */
import type { MusicSection, MusicTrack } from '../../../../shared/music/model'
import { bulkInactivePlan, isTrackInactive } from '../../../../shared/music/inactiveTracks'
import { Button } from '../../ui/Button'
import { Switch } from '../../ui/Toggle'
import { InspectorGroup } from '../InspectorGroup'
import { useMixerSelection } from '../../store/mixerSelection'
import { setTrackInactive, setTracksInactive } from '../../store/inactiveTracks'

const note = (err: string | null): void => {
  if (err) window.dispatchEvent(new CustomEvent('mm-notice', { detail: err }))
}

export function InactiveTrackControls({ section, track }: { section: MusicSection; track: MusicTrack }): React.JSX.Element {
  const picked = [...useMixerSelection()]
  const inactive = isTrackInactive(track)
  const toInactive = bulkInactivePlan(section, picked, true).length
  const toActive = bulkInactivePlan(section, picked, false).length
  return (
    <InspectorGroup title="Inactive" hint="Keep the track but stop loading, playing and rendering it" openFor={['audioTrack']}>
      <div className="inspector-fields" data-testid="inactive-track">
        <Switch
          label="Inactive"
          checked={inactive}
          testId="inactive-track-switch"
          title="While on, this track is not loaded, played or exported. All its settings stay; turn it off to restore it exactly"
          onChange={(on) => note(setTrackInactive(track.id, on))}
        />
        {picked.length > 1 && (
          <div className="inspector-actions">
            <Button
              kind="ghost"
              data-testid="inactive-bulk-off"
              disabled={toInactive === 0}
              onClick={() => note(setTracksInactive(section, picked, true))}
            >
              Make {toInactive} selected inactive
            </Button>
            <Button
              kind="ghost"
              data-testid="inactive-bulk-on"
              disabled={toActive === 0}
              onClick={() => note(setTracksInactive(section, picked, false))}
            >
              Make {toActive} selected active
            </Button>
          </div>
        )}
      </div>
    </InspectorGroup>
  )
}
