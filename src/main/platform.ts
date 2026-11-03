/**
 * Seams to the host (Electron) so the lock code can run, and be tested, without it: where the data
 * folder is and how small blobs are sealed with the Windows account (DPAPI). `index.ts` installs the real ones.
 */
export interface Sealer {
  available: () => boolean
  seal: (text: string) => Buffer
  unseal: (buf: Buffer) => string
}

let sealer: Sealer | null = null
let dir = ''

export const setSealer = (s: Sealer | null): void => {
  sealer = s
}
export const setDataDir = (d: string): void => {
  dir = d
}
export const dataDir = (): string => {
  if (!dir) throw new Error('The data folder is not set.')
  return dir
}
export const sealerAvailable = (): boolean => !!sealer && sealer.available()
export const sealText = (text: string): Buffer => {
  if (!sealer) throw new Error('Sealing is not available.')
  return sealer.seal(text)
}
export const unsealText = (buf: Buffer): string => {
  if (!sealer) throw new Error('Sealing is not available.')
  return sealer.unseal(buf)
}

let clock: () => number = () => Date.now()
/** The current time in ms. Tests and isolated manual runs may replace it. */
export const now = (): number => clock()
export const setClock = (fn: (() => number) | null): void => {
  clock = fn ?? (() => Date.now())
}
