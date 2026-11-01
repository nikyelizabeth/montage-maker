import { formatTime } from '../../../shared/timeline'
import { displayTitle, titleTip } from '../../../shared/titles'
import type { AudioTrack } from '../../../shared/types'
import { renameTracks } from '../store/titles'
import { TitleEdit } from './TitleEdit'

interface Props {
  audio: AudioTrack[]
  onChange: (audio: AudioTrack[]) => void
  onImport: (paths: string[]) => void
  onFromLibrary?: () => void
}

export function AudioPanel({ audio, onChange, onImport, onFromLibrary }: Props): React.JSX.Element {
  const move = (i: number, dir: -1 | 1): void => {
    const j = i + dir
    if (j < 0 || j >= audio.length) return
    const next = [...audio]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const total = audio.reduce((s, t) => s + t.duration, 0)

  return (
    <div className="panel audio">
      <div className="panel-header">
        <h2>
          Music <span className="muted">{audio.length} tracks · {formatTime(total)}</span>
        </h2>
        <div className="row">
          <button title="Choose sound files to add to the end of the music list; tracks play back to back" onClick={async () => onImport(await window.api.pickFiles('audio'))}>
            Add music
          </button>
          {onFromLibrary && (
            <button title="Pick sound files (or the sound of videos) kept in the Library" onClick={onFromLibrary}>
              From Library…
            </button>
          )}
          <button
            disabled={audio.length === 0}
            title={audio.length === 0 ? 'No music to remove' : 'Remove every track from this project (the files themselves are kept)'}
            onClick={() => onChange([])}
          >
            Clear
          </button>
        </div>
      </div>
      {audio.length === 0 ? (
        <div className="empty small">No music yet. Tracks play back to back in this order.</div>
      ) : (
        <ol className="tracks">
          {audio.map((t, i) => (
            <li key={t.id}>
              <span className="track-name">
                <TitleEdit shown={displayTitle(t)} title={t.title} name={t.name} tip={titleTip(t)} onRename={(text) => renameTracks(new Map([[t.id, text]]))} />
              </span>
              <span className="muted">{formatTime(t.duration)}</span>
              <button
                className="icon"
                disabled={i === 0}
                aria-label={`Move ${displayTitle(t)} up`}
                title={i === 0 ? 'Already the first track' : 'Play this track one place earlier'}
                onClick={() => move(i, -1)}
              >
                ▲
              </button>
              <button
                className="icon"
                disabled={i === audio.length - 1}
                aria-label={`Move ${displayTitle(t)} down`}
                title={i === audio.length - 1 ? 'Already the last track' : 'Play this track one place later'}
                onClick={() => move(i, 1)}
              >
                ▼
              </button>
              <button
                className="icon"
                aria-label={`Remove ${displayTitle(t)}`}
                title="Remove this track from the project (the file itself is kept)"
                onClick={() => onChange(audio.filter((a) => a.id !== t.id))}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
