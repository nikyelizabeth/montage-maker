import { readMusic } from '../../../../shared/music/model'
import { COMBINED_MUSIC_EMPTY } from '../../../../shared/emptyStates'
import { EmptyState } from '../EmptyState'
import { Arrangement } from './Arrangement'

/**
 * Combined Studio: the project's music tracks (waveforms, clips, section ruler) in a band under the video timeline.
 * It is the same Arrangement the Music Studio shows, read from the same project music; nothing is copied. No audio
 * engine work happens here (playback sync belongs to the Music Studio workspace), and a project without music gets the
 * shared empty state with the real "Add audio" command. Features not built yet (energy curve, cuts, pulse) are not drawn.
 */
export function CombinedMusicLanes({ music }: { music: unknown }): React.JSX.Element {
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : null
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
