/**
 * Protected-project clipboard writes go through main (timed clear + Windows history exclusion).
 * Views call this helper so they do not touch the preload bridge directly.
 */
export type WriteProtectedResult = { ok: true } | { ok: false; reason: 'blocked' | 'empty' }

export async function writeProtectedClipboard(text: string): Promise<WriteProtectedResult> {
  try {
    return await window.api.clipboard.writeProtected(text)
  } catch {
    return { ok: false, reason: 'empty' }
  }
}
