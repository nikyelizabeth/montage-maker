import React from 'react'
import { statusLabel } from '../../../../shared/music/engineStatus'
import { useLostDeviceStatus } from '../../store/lostDeviceStatus'

/**
 * Music Video studio: tells the person when the audio device is lost while they work (disconnected, or closed after it had
 * been open), with the same status text as the Music studio. Shown in the shared status strip, so it is visible in every
 * Music Video view (Quick, Advanced, empty). Clears when the device is open again (the engine reopens on replug).
 */
export function CombinedAudioStatus(): React.JSX.Element | null {
  const status = useLostDeviceStatus()
  if (!status) return null
  const text = statusLabel(status)
  return (
    <span className="strip-audio" role="status" aria-live="polite" data-testid="audio-status" data-state={status.kind} title={text}>
      <span aria-hidden="true">⚠ </span>
      {text}
    </span>
  )
}
