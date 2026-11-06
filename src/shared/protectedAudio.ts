/** Opaque references into the profile's private encrypted audio store. No filesystem path crosses IPC. */
export interface ProtectedAudioRef { domain: string; id: string }
export function parseProtectedAudioRef(ref: string): ProtectedAudioRef | null {
  const match = /^mmaudio:([0-9a-f]{32}):([0-9a-f]{64})$/.exec(ref)
  return match ? { domain: match[1]!, id: match[2]! } : null
}
export const isProtectedAudioRef = (ref: string): boolean => parseProtectedAudioRef(ref) !== null

export function parseProtectedRecordingRef(ref: string): { domain: string; takeId: string; track: number } | null {
  const match = /^mmrecord:([0-9a-f]{32}):([0-9a-f]{32}):(\d{1,2})$/.exec(ref)
  if (!match || Number(match[3]) > 31) return null
  return { domain: match[1]!, takeId: match[2]!, track: Number(match[3]) }
}
