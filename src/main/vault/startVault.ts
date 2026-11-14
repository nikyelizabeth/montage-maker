import path from 'node:path'
import { existsSync } from 'node:fs'
import { selectCryptoBackend, type SelectResult } from './selectBackend'
import { VaultClient } from '../vaultClient'

/** The key vault ships dark: it starts only when MM_KEY_VAULT=1 until the packaging + unlock-prompt steps land. */
export function vaultEnabled(env: NodeJS.ProcessEnv): boolean {
  return env['MM_KEY_VAULT'] === '1'
}

/** Packaged: <resources>/vault/mm-vault.exe. Dev: the `npm run build:vault` output. Returns null when absent. */
export function vaultExePath(o: { packaged: boolean; resourcesPath: string; appPath: string; exists?: (p: string) => boolean }): string | null {
  const exists = o.exists ?? existsSync
  const p = o.packaged
    ? path.join(o.resourcesPath, 'vault', 'mm-vault.exe')
    : path.join(o.appPath, 'native', 'vault', 'build', 'Release', 'mm-vault.exe')
  return exists(p) ? p : null
}

export interface StartVaultOptions {
  env: NodeJS.ProcessEnv
  exePath: string | null
  /** Explicit user choice only (a dialog); never answered automatically. */
  confirmJsFallback: (reason: string) => Promise<boolean>
  log: (line: string) => void
}

/**
 * Called once at startup, before any key handle exists. Returns null when the vault is not enabled (JS backend stays,
 * unchanged behaviour). When enabled but unavailable, the user must accept the JS fallback or this throws.
 */
export async function startVaultIfEnabled(o: StartVaultOptions): Promise<SelectResult | null> {
  if (!vaultEnabled(o.env)) return null
  const exe = o.exePath
  return selectCryptoBackend({
    launch: async () => {
      if (!exe) throw new Error('mm-vault.exe was not found')
      return VaultClient.launch(exe)
    },
    confirmJsFallback: o.confirmJsFallback,
    log: o.log
  })
}
