import { useEffect, useRef, useState } from 'react'
import { parseDeviceState } from '../../../shared/audioDevices'
import { lostDeviceStatus, type EngineStatus } from '../../../shared/music/engineStatus'

/**
 * The live "sound lost" status for a studio that does not own the audio device (Music Video): null while all is well,
 * the standard unavailable status while the device is disconnected (or closed after having been open). Listens to
 * `audio:state` only; it never opens, closes or starts the engine.
 */
export function useLostDeviceStatus(): EngineStatus | null {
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
  return status
}
