/** Native protocol7 input lease; authority/routing and timestamp conversion belong to main. */
import { validateRecordedMidiPacket } from './music/midiRecording'
import type { MidiInputTimestamp } from './midiClock'
export interface NativeMidiInputPacket extends MidiInputTimestamp { data: number[] }
export interface MidiInputLease {
  leaseId: number; packets: NativeMidiInputPacket[]; interrupted: boolean; pending: boolean; capturing: boolean
  accepted: number; unsupported: number; refused: number; timing: number
  [unknown: string]: unknown
}
const whole = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
export function parseMidiInputLease(raw: unknown): MidiInputLease | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const value = raw as MidiInputLease
  if (!whole(value.leaseId, 2 ** 40) || !Array.isArray(value.packets) || value.packets.length > 128 || ((value.leaseId === 0) !== (value.packets.length === 0))) return null
  for (const key of ['interrupted', 'pending', 'capturing'] as const) if (typeof value[key] !== 'boolean') return null
  if (value.leaseId > 0 && !value.pending) return null
  for (const key of ['accepted', 'unsupported', 'refused', 'timing'] as const) if (!whole(value[key])) return null
  try {
    for (const packet of value.packets) {
      if (!packet || !Number.isFinite(packet.deviceTimeSeconds) || packet.deviceTimeSeconds < 0 || !Number.isFinite(packet.receivedDeviceTimeSeconds) || packet.receivedDeviceTimeSeconds < 0 || !whole(packet.receivedHostNs)) return null
      validateRecordedMidiPacket({ sample: 0, inputId: 'validated-native-input', bytes: packet.data })
      // Current native input contract is short channel-voice MIDI only, not offline SysEx support.
      if (packet.data.length > 3 || packet.data[0] >= 0xf0) return null
    }
  } catch { return null }
  return value
}
