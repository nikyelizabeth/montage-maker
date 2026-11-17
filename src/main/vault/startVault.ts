import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { selectCryptoBackend, type SelectResult } from './selectBackend'
import { VaultClient } from '../vaultClient'
import { excludeFromWer } from '../crashSetup'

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

/**
 * Throws unless the exe's SHA-256 equals the `<exe>.sha256` sidecar written at build time. Packaged builds require the
 * sidecar (missing = failure); dev builds skip the check when it is absent. A mismatch is never launched.
 */
export function verifyVaultExe(exe: string, required: boolean): void {
  const side = `${exe}.sha256`
  if (!existsSync(side)) {
    if (required) throw new Error('mm-vault.exe has no integrity hash file')
    return
  }
  const expected = readFileSync(side, 'utf8').trim().toLowerCase()
  const actual = createHash('sha256').update(readFileSync(exe)).digest('hex')
  if (expected !== actual) throw new Error('mm-vault.exe failed its integrity check (hash mismatch)')
}

export interface StartVaultOptions {
  env: NodeJS.ProcessEnv
  exePath: string | null
  /** Packaged builds: the hash sidecar is mandatory. */
  requireHash?: boolean
  /** Explicit user choice only (a dialog); never answered automatically. */
  confirmJsFallback: (reason: string) => Promise<boolean>
  log: (line: string) => void
  onVaultDied?: () => void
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
      verifyVaultExe(exe, o.requireHash ?? false)
      // Best effort and idempotent: keeps Windows Error Reporting from collecting the process that holds keys.
      excludeFromWer(path.basename(exe))
      return VaultClient.launch(exe)
    },
    confirmJsFallback: o.confirmJsFallback,
    log: o.log,
    onVaultDied: o.onVaultDied
  })
}
