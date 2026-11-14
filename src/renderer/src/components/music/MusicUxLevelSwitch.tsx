import { SegmentedControl } from '../../ui'
import { useMusicUxLevel, setMusicUxLevel } from './musicUxLevelStore'
import { MUSIC_UX_LEVEL_LABELS, MUSIC_UX_LEVELS, type MusicUxLevel } from './musicUxLevels'

/**
 * Quick / Standard / Pro for Music effect surfaces. Presentation only; does not mutate the song.
 */
export function MusicUxLevelSwitch(): React.JSX.Element {
  const level = useMusicUxLevel()
  return (
    <div className="music-ux-level" data-testid="music-ux-level" data-level={level}>
      <SegmentedControl
        showLabel
        label="Detail"
        items={MUSIC_UX_LEVELS.map((id) => ({
          id,
          label: MUSIC_UX_LEVEL_LABELS[id],
          testId: `music-ux-level-${id}`,
          title: `${MUSIC_UX_LEVEL_LABELS[id]} detail (view only; does not change the song)`
        }))}
        value={level}
        onChange={(id) => setMusicUxLevel(id as MusicUxLevel)}
      />
    </div>
  )
}
