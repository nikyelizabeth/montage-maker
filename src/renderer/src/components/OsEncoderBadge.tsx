import { Badge } from '../ui'
import { InfoTip } from './InfoTip'
import { OS_ENCODER_BADGE, OS_ENCODER_CONS, OS_ENCODER_PROS } from '../../../shared/osEncoders'
import { resolveBuildProfile } from '../../../shared/codecBackends'
import type { VideoCodecId } from '../../../shared/exportFormats'

/**
 * "Uses Windows encoder" on H.264 in public-safe (release) builds, where H.264 and its AAC sound are made by Windows'
 * own encoders (owner decision 2026-11-13 02:15), with the pros and cons behind an info tip. Private builds: nothing.
 */
export function OsEncoderBadge({ video }: { video: VideoCodecId }): React.JSX.Element | null {
  if (video !== 'h264' || resolveBuildProfile() !== 'public-safe') return null
  return (
    <span className="row" data-testid="os-encoder-badge">
      <Badge tone="neutral">{OS_ENCODER_BADGE}</Badge>
      <InfoTip topic={OS_ENCODER_BADGE}>
        <p>H.264 video and its AAC sound are made by the encoders built into Windows.</p>
        <ul>
          {OS_ENCODER_PROS.map((p) => <li key={p}>+ {p}</li>)}
          {OS_ENCODER_CONS.map((c) => <li key={c}>− {c}</li>)}
        </ul>
      </InfoTip>
    </span>
  )
}
