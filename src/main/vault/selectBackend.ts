import { installCryptoBackend, type CryptoBackend } from './cryptoBackend'
import { VaultCryptoBackend } from './vaultBackend'
import type { VaultClient } from '../vaultClient'

export interface SelectOptions {
  /** Starts the vault (normally `() => VaultClient.launch(exePath)`). */
  launch: () => Promise<VaultClient>
  /**
   * Called only when the vault cannot be started. Return true ONLY after the user explicitly accepted continuing with
   * the in-process (JS) crypto backend in the unlock prompt; false (or a throw) aborts the unlock. There is no
   * automatic fallback: a missing or broken vault never silently weakens key protection.
   */
  confirmJsFallback: (reason: string) => Promise<boolean>
  log: (line: string) => void
  /** Vault process exited while in use: every key it held is gone. The caller fails closed (locks) so the user re-unlocks. */
  onVaultDied?: () => void
  /** Install target; tests pass a fresh one. Defaults to the global switchable facade. */
  install?: (b: CryptoBackend, log: (line: string) => void) => void
}

export type SelectResult = { backend: 'vault' | 'js'; keysLocked?: boolean }

/** Picks the crypto backend before the first key is adopted. Throws when the vault is unavailable and the user declined the JS fallback. */
export async function selectCryptoBackend(o: SelectOptions): Promise<SelectResult> {
  const install = o.install ?? installCryptoBackend
  let client: VaultClient | undefined
  try {
    client = await o.launch()
    const info = client.ping()
    if (!info.keysLocked) o.log('mm-vault: key pages are not VirtualLock\'ed (lock quota refused); continuing, surfaced in Security status')
    install(new VaultCryptoBackend(client), o.log)
    if (o.onVaultDied) {
      const died = o.onVaultDied
      client.onDeath(() => { o.log('mm-vault exited unexpectedly; failing closed'); died() })
    }
    return { backend: 'vault', keysLocked: info.keysLocked }
  } catch (e) {
    try { client?.close() } catch { /* already gone */ }
    const reason = e instanceof Error ? e.message : String(e)
    o.log(`mm-vault unavailable: ${reason}`)
    let accepted = false
    try { accepted = await o.confirmJsFallback(reason) } catch { accepted = false }
    if (!accepted) throw new Error(`The key vault could not start and the in-process fallback was not accepted: ${reason}`)
    o.log('crypto backend fallback to js ACCEPTED by user')
    return { backend: 'js' }
  }
}
