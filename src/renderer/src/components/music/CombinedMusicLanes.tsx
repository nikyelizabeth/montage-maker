import { useEffect } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { COMBINED_MUSIC_EMPTY } from '../../../../shared/emptyStates'
import { EmptyState } from '../EmptyState'
import { Arrangement } from './Arrangement'
import { useTrackCommands } from './useTrackCommands'

const COMBINED_WANT_HEIGHT = 560

/**
 * Combined Studio: the project's music tracks (waveforms, clips, section ruler) in a band under the video timeline.
 * It is the same Arrangement the Music Studio shows, read from the same project music; nothing is copied. No audio
 * engine work happens here (playback sync belongs to the Music Studio workspace), and a project without music gets the
 * shared empty state with the real "Add audio" command. Features not built yet (energy curve, cuts, pulse) are not drawn.
 */
export function CombinedMusicLanes({ music, onWantHeight }: { music: unknown; onWantHeight?: (px: number) => void }): React.JSX.Element {
  // The two bands need room: ask the timeline pane for it once when Combined opens (never shrinks a taller pane).
  // Capped at half the window so the preview keeps >= 30% of it; the lanes scroll instead.
  useEffect(() => onWantHeight?.(Math.min(COMBINED_WANT_HEIGHT, Math.round(window.innerHeight * 0.5))), []) // eslint-disable-line react-hooks/exhaustive-deps
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : null
  // Same registry bindings as MusicWorkspace so mute/solo/add-group work on Music Video.
  useTrackCommands(section)
  return (
    <div className="combined-music" data-testid="combined-music" data-state={section ? 'content' : 'empty'}>
      {section ? (
        <div className="combined-music-arr">
          <Arrangement section={section} />
        </div>
      ) : (
        <EmptyState model={COMBINED_MUSIC_EMPTY} compact />
      )}
    </div>
  )
}
