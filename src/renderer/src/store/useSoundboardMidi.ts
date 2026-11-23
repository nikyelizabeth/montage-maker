import { useEffect, useRef } from 'react'
import { createMidiPadInput, type createSoundboardController } from '../../../shared/live/soundboardRuntime'

type Controller = ReturnType<typeof createSoundboardController>

/**
 * Global MIDI pads: main forwards raw note/CC bytes while subscribed (flag + unlocked gated there); pad rules run
 * here. Lives in the model layer so the panel does not call IPC directly.
 */
export function useSoundboardMidi(controller: Controller, locked: boolean, armed: boolean, onHandled: () => void): void {
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  const armedRef = useRef(armed)
  armedRef.current = armed
  const handledRef = useRef(onHandled)
  handledRef.current = onHandled
  useEffect(() => {
    const bridge = window.api.audio?.liveSoundboardMidi
    if (!bridge) return
    const input = createMidiPadInput(controller, () => ({ focused: true, locked: lockedRef.current, armed: armedRef.current }))
    const off = bridge.onMidi((bytes) => {
      if (Array.isArray(bytes)) { input(bytes as number[]); handledRef.current() }
    })
    void bridge.subscribe(true)
    return () => { off(); void bridge.subscribe(false) }
  }, [controller])
}
