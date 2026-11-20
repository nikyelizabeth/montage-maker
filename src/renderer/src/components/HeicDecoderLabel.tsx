import { Badge } from '../ui'
import { heicDecoderInfo, heicPrefersOs } from '../../../shared/stillGif'
import { InfoTip } from './InfoTip'

function platformWin(): boolean {
  if (typeof navigator === 'undefined') return false
  const p = navigator.platform || ''
  return /Win/i.test(p)
}

/**
 * Convert / import chip naming the HEIC decode preference (COLOUR-HEIC).
 * Windows prefers the OS HEIF decoder; elsewhere (and when OS HEIF is missing) the bundled libheif path.
 * Live OS-availability is probed in main on first decode; this label matches the preferred routing.
 */
export function HeicDecoderLabel(): React.JSX.Element {
  const win = platformWin()
  const info = heicDecoderInfo(win ? 'win32' : 'linux', win ? null : false)
  const prefersOs = heicPrefersOs(win ? 'win32' : 'linux')
  return (
    <span className="row" data-testid="heic-decoder-label" data-heic-decoder={info.id}>
      <Badge tone="neutral">{info.badge}</Badge>
      <InfoTip topic="HEIC decoder">
        <p>{info.detail}</p>
        {prefersOs && info.id === 'os' && (
          <p>If Windows HEIF is not installed or a photo fails to decode that way, Montage Mirage falls back to the bundled libheif decoder automatically.</p>
        )}
      </InfoTip>
    </span>
  )
}
