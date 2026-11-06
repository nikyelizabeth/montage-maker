/** Opaque references into the profile's private encrypted audio store. No filesystem path crosses IPC. */
export interface ProtectedAudioRef { domain: string; id: string }
export function parseProtectedAudioRef(ref: string): ProtectedAudioRef | null {
  const match = /^mmaudio:([0-9a-f]{32}):([0-9a-f]{64})$/.exec(ref)
  return match ? { domain: match[1]!, id: match[2]! } : null
}
export const isProtectedAudioRef = (ref: string): boolean => parseProtectedAudioRef(ref) !== null
