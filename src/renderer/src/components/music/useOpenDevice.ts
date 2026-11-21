import { useSyncExternalStore } from 'react'
import { parseDeviceState, type DeviceState } from '../../../../shared/audioDevices'

/** Rate and backend of the open audio device; null while no device is open (closed, disconnected or never opened). */
export interface OpenDevice { sampleRate: number; backend: string | undefined }

/** The open device of a broadcast `audio:state` value; anything but an open device with a known rate is null. */
export function openDeviceOf(st: DeviceState): OpenDevice | null {
  if (st.state !== 'open' || !(st.sampleRate > 0)) return null
  return { sampleRate: st.sampleRateChangedTo && st.sampleRateChangedTo > 0 ? st.sampleRateChangedTo : st.sampleRate, backend: st.backend }
}

// Read only: listens to `audio:state` (the broadcast every device open / close / unplug sends). It never asks the engine,
// opens a device or starts the audio service, so it is safe from module load (video-only projects never start audio).
let current: OpenDevice | null = null
let subscribed = false
const listeners = new Set<() => void>()

function ensureSubscribed(): void {
  if (subscribed) return
  const onState = (globalThis as { window?: { api?: { audio?: { onState?: (cb: (s: unknown) => void) => () => void } } } }).window?.api?.audio?.onState
  if (typeof onState !== 'function') return
  subscribed = true
  onState((s) => {
    const next = s === undefined ? null : openDeviceOf(parseDeviceState(s))
    if (next?.sampleRate === current?.sampleRate && next?.backend === current?.backend) return
    current = next
    listeners.forEach((l) => l())
  })
}
// Subscribe as soon as the module loads, so a device opened before any insert editor mounts is still known.
ensureSubscribed()

/** The open device (rate + backend) for the insert editors; null while none is open. */
export function useOpenDevice(): OpenDevice | null {
  ensureSubscribed()
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => current, () => null)
}
