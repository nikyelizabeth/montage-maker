/**
 * Seams to the host (Electron) so the lock code can run, and be tested, without it: where the data
 * folder is and how small blobs are sealed with the Windows account (DPAPI). `index.ts` installs the real ones.
 */
export interface Sealer {
  available: () => boolean
  seal: (text: string) => Buffer
  unseal: (buf: Buffer) => string
  /** Optional: why sealing is refused now (null = fine). */
  problem?: () => string | null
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

/** The slice of Electron's `safeStorage` the guard needs (injectable for tests). */
export interface SafeStorageLike {
  isEncryptionAvailable: () => boolean
  getSelectedStorageBackend?: () => string
}

/**
 * Why `safeStorage` must not be trusted to seal secrets, or null when it can. On Linux a keyring is required:
 * the "basic_text" backend (and "unknown") stores a fixed key in the clear, which is not protection.
 */
export function safeStorageProblem(ss: SafeStorageLike, platform: string = process.platform): string | null {
  let ok = false
  try {
    ok = ss.isEncryptionAvailable()
  } catch {
    ok = false
  }
  if (!ok) {
    return platform === 'linux'
      ? 'No system keyring is available, so secrets cannot be stored safely. Install and enable a keyring such as GNOME Keyring or KWallet, then restart.'
      : 'System data protection is not available, so secrets cannot be stored safely.'
  }
  if (platform === 'linux') {
    let backend = ''
    try {
      backend = ss.getSelectedStorageBackend?.() ?? ''
    } catch {
      backend = ''
    }
    if (backend === 'basic_text' || backend === 'unknown' || backend === '') {
      return 'The system keyring is not active (only plain-text storage was found), so secrets cannot be stored safely. Install and enable a keyring such as GNOME Keyring or KWallet, then restart.'
    }
  }
  return null
}

/** The host sealer over Electron `safeStorage`; `available()` is false whenever `safeStorageProblem` reports one. */
export const electronSealer = (ss: SafeStorageLike & { encryptString: (t: string) => Buffer; decryptString: (b: Buffer) => string }, platform: string = process.platform): Sealer => ({
  available: () => safeStorageProblem(ss, platform) === null,
  seal: (t) => {
    const p = safeStorageProblem(ss, platform)
    if (p) throw new Error(p)
    return ss.encryptString(t)
  },
  unseal: (b) => ss.decryptString(b),
  problem: () => safeStorageProblem(ss, platform)
})

/** Set only by a host sealer that reports a problem (the real Electron one): the reason protected profiles are refused now. */
export const sealerRefusal = (): string | null => (sealer?.problem ? sealer.problem() : null)

/** Null when sealing works now, else the message to show. */
export const sealerProblem = (): string | null => {
  if (!sealer) return 'Sealing is not available.'
  return sealer.problem ? sealer.problem() : sealer.available() ? null : 'System data protection is not available, so secrets cannot be stored safely.'
}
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
