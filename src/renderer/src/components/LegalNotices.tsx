import { noticesFor } from '../../../shared/notices'
import { resolveBuildProfile } from '../../../shared/codecBackends'
import { FFMPEG_LGPL3_TEXT } from './LegalFfmpegLicence'

/**
 * The third-party list in About (help.about). A public-safe (release) build ships the LGPL FFmpeg, so it also shows
 * the LGPL-3.0 text; the GPL-3.0 text it builds on and NOTICE-FFmpeg.txt are installed next to ffmpeg.exe.
 */
export function LegalNotices(): React.JSX.Element {
  const publicSafe = resolveBuildProfile() === 'public-safe'
  return (
    <>
      <ul className="hint">
        {noticesFor().map((n) => (
          <li key={n.name}>
            <strong>{n.name}</strong>: {n.use}. Licence: {n.licence}. {n.source}
          </li>
        ))}
      </ul>
      {publicSafe ? (
        <details data-testid="legal-ffmpeg-lgpl">
          <summary>FFmpeg licence: GNU LGPL version 3</summary>
          <pre className="hint">{FFMPEG_LGPL3_TEXT}</pre>
        </details>
      ) : null}
    </>
  )
}
