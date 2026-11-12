import { isProtectedPath } from '../../../shared/library'
import { baseName, formatBytes, formatClock, type PlayerProbe } from '../../../shared/player'

const kindName = (k: string): string => (k === 'image' ? 'Picture' : k === 'gif' ? 'GIF' : k === 'audio' ? 'Audio' : 'Video')

export function MediaPlayerInfo({
  title,
  itemPath,
  info,
  kind,
  natural,
  dur,
  timed
}: {
  title: string
  itemPath: string
  info: PlayerProbe | null
  kind: string
  natural: { w: number; h: number } | null
  dur: number
  timed: boolean
}): React.JSX.Element {
  return (
    <dl className="player-info" aria-label="Media information">
      <dt>Name</dt>
      <dd>{title}</dd>
      {!isProtectedPath(itemPath) && baseName(itemPath) !== title && (
        <>
          <dt>File</dt>
          <dd>{baseName(itemPath)}</dd>
        </>
      )}
      {info?.folder && !isProtectedPath(itemPath) && (
        <>
          <dt>Folder</dt>
          <dd title={info.folder}>{info.folder}</dd>
        </>
      )}
      {info?.size != null && (
        <>
          <dt>File size</dt>
          <dd>{formatBytes(info.size)}</dd>
        </>
      )}
      {info?.modified != null && (
        <>
          <dt>Modified</dt>
          <dd>{new Date(info.modified).toLocaleString()}</dd>
        </>
      )}
      <dt>Type</dt>
      <dd>
        {kindName(kind)}
        {isProtectedPath(itemPath) ? ' · protected' : ''}
      </dd>
      {natural && natural.w > 0 && (
        <>
          <dt>Resolution</dt>
          <dd>
            {natural.w} × {natural.h}
          </dd>
        </>
      )}
      {dur > 0 && (
        <>
          <dt>Duration</dt>
          <dd>{formatClock(dur)}</dd>
        </>
      )}
      {info?.videoCodec && (
        <>
          <dt>Video codec</dt>
          <dd>
            {info.videoCodec}
            {info.alpha ? ' (with transparency)' : ''}
          </dd>
        </>
      )}
      {info?.audioCodec && (
        <>
          <dt>Audio codec</dt>
          <dd>{info.audioCodec}</dd>
        </>
      )}
      {info?.fps ? (
        <>
          <dt>Frame rate</dt>
          <dd>{info.fps} fps</dd>
        </>
      ) : null}
      {isProtectedPath(itemPath) && timed && (
        <>
          <dt>Codec</dt>
          <dd className="muted">Not read for protected items</dd>
        </>
      )}
    </dl>
  )
}
