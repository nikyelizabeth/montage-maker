/** Model helpers so Thumb cards do not call window.api themselves (UI layer ratchet). */

export const fetchThumbnail = (file: string): Promise<string | null> => window.api.thumbnail(file)

export const fetchWaveform = (file: string): Promise<Uint8Array | null> => window.api.preview.waveform(file)

export const peekVideoProxy = (file: string): Promise<string | null> =>
  window.api.preview.peekProxy({ path: file, kind: 'video' }).catch(() => null)
