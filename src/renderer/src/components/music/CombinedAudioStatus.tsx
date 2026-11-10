import React, { useEffect, useRef, useState } from 'react'
import { parseDeviceState } from '../../../../shared/audioDevices'
import { lostDeviceStatus, statusLabel, type EngineStatus } from '../../../../shared/music/engineStatus'
import { Notice } from '../../ui'

/**
 * Music Video studio: tells the person when the audio device is lost while they work (disconnected, or closed after it had
 * been open), with the same status text as the Music studio. Listens only; it never opens, closes or starts the engine.
 * Clears when the device is open again (the engine reopens on replug).
 */
export function CombinedAudioStatus(): React.JSX.Element | null {
  const [status, setStatus] = useState<EngineStatus | null>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    let alive = true
    const off = window.api.audio.onState((s) => {
      if (!alive) return
      const st = parseDeviceState(s)
      setStatus(lostDeviceStatus(st, wasOpen.current))
      if (st.state === 'open') wasOpen.current = true
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  if (!status) return null
  return (
    <Notice tone="warn" testId="audio-status">
      {statusLabel(status)}
    </Notice>
  )
}
