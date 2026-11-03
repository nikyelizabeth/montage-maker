import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { writeAtomic } from './atomic'

/**
 * The app lock's file (`vault.json`) with a previous good copy beside it (`vault.json.bak`). Both are
 * replaced atomically, so a crash leaves either the old or the new file, never half of one. A file
 * that can't be read must never count as "no lock".
 */

export type VaultLoad = { kind: 'ok'; value: Record<string, unknown>; fromBackup: boolean } | { kind: 'missing' } | { kind: 'damaged' }

/** The parsed vault, or null when the text isn't a JSON object. */
export function parseVault(text: string | null): Record<string, unknown> | null {
  if (text === null) return null
  try {
    const v = JSON.parse(text) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** File text, null when there is no such file, undefined when it exists but can't be read. */
function readText(file: string): string | null | undefined {
  try {
    return readFileSync(file, 'utf8')
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'ENOENT' ? null : undefined
  }
}

/**
 * Decides what the vault files hold: the main file when it parses, else the backup copy; "missing"
 * only when neither file exists; "damaged" when one exists but nothing can be parsed.
 */
export function chooseVault(main: string | null | undefined, backup: string | null | undefined): VaultLoad {
  const a = parseVault(main ?? null)
  if (a) return { kind: 'ok', value: a, fromBackup: false }
  const b = parseVault(backup ?? null)
  if (b) return { kind: 'ok', value: b, fromBackup: true }
  return main === null && backup === null ? { kind: 'missing' } : { kind: 'damaged' }
}

export const backupPath = (file: string): string => `${file}.bak`

export function loadVault(file: string): VaultLoad {
  return chooseVault(readText(file), readText(backupPath(file)))
}

/** Keeps the current file as the backup when it is good, then replaces it. */
export async function saveVault(file: string, text: string): Promise<void> {
  const current = await readFile(file, 'utf8').catch(() => null)
  if (parseVault(current)) await writeAtomic(backupPath(file), current!)
  await writeAtomic(file, text)
}

/** Replaces the vault and makes the backup copy identical to it: no earlier wraps stay readable beside it (used when a PIN is disabled). */
export async function saveVaultFresh(file: string, text: string): Promise<void> {
  await writeAtomic(file, text)
  await writeAtomic(backupPath(file), text)
}

/** Synchronous atomic replace for the moment the app quits (no backup rotation). */
export function saveVaultSync(file: string, text: string): void {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, text)
  renameSync(tmp, file)
}
