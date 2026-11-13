/** ST6a cp2: validation of the native midiSyncPull result. Pure; main feeds the parsed packets to the sync followers. */
export interface MidiSyncPacket { data: number[]; receivedHostNs: number }
export interface MidiSyncPull { packets: MidiSyncPacket[]; enabled: boolean; accepted: number; dropped: number; nowHostNs: number }

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0

/** Returns null for anything that is not a well-formed pull result (never partially trusts a bad reply). */
export function parseMidiSyncPull(raw: unknown): MidiSyncPull | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const v = raw as Record<string, unknown>
  if (!Array.isArray(v['packets']) || v['packets'].length > 256 || typeof v['enabled'] !== 'boolean' || !whole(v['accepted']) || !whole(v['dropped']) || !whole(v['nowHostNs'])) return null
  const packets: MidiSyncPacket[] = []
  for (const p of v['packets'] as unknown[]) {
    if (!p || typeof p !== 'object') return null
    const { data, receivedHostNs } = p as { data?: unknown; receivedHostNs?: unknown }
    if (!Array.isArray(data) || data.length < 1 || data.length > 16 || !data.every(b => Number.isInteger(b) && b >= 0 && b <= 255) || !whole(receivedHostNs)) return null
    packets.push({ data: data as number[], receivedHostNs })
  }
  return { packets, enabled: v['enabled'] as boolean, accepted: v['accepted'] as number, dropped: v['dropped'] as number, nowHostNs: v['nowHostNs'] as number }
}
