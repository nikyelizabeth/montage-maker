/**
 * Suspend/hibernate key wipe (docs/SECURITY.md "Suspend and hibernation").
 * `suspend` fires right before Windows may write hiberfil.sys, so held keys are zeroed in the same tick
 * as the event; only then does the slower orderly lock (hooks, async cleanup) run.
 */
export interface PowerEvents {
  on(event: 'suspend' | 'lock-screen', listener: () => void): unknown
}

export interface SuspendWipeDeps {
  /** Synchronous: zeroes every held key (keyring.zeroAll). */
  zeroKeys: () => void
  /** The orderly lock chain (app lock + areas); may be async. */
  orderlyLock: () => void
  /** Tell windows to pause (suspend only). */
  onSuspend?: () => void
}

export function bindSuspendWipe(power: PowerEvents, d: SuspendWipeDeps): void {
  power.on('suspend', () => {
    try { d.zeroKeys() } finally {
      try { d.onSuspend?.() } finally { d.orderlyLock() }
    }
  })
  // A locked screen keeps the process running (no hiberfil risk): orderly lock only, so the
  // "lock folders on sleep" setting still decides about open protected folders.
  power.on('lock-screen', () => d.orderlyLock())
}
