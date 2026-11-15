/**
 * The sealed store of saved Browser passwords (D5). One file in the data folder, `browser-passwords.bin`, which is not
 * an `AppFile` (so backups, the encryption sweep and exports never include it) and is removed with the app data.
 *
 * Layers: the JSON is sealed with the Windows account (Electron `safeStorage`/DPAPI: another PC or Windows user cannot
 * open it). While an app lock exists the JSON is first encrypted with a key derived (HKDF) from the app lock's data key,
 * so the file is also unusable while the app is locked. The store is read per operation and never cached: callers hold
 * the decrypted data only for the length of one action. If the file cannot be opened (another Windows account, a
 * replaced lock) it is reported as `unreadable` and left untouched until the user explicitly resets it.
 */
import { sealerProblem, sealText, unsealText } from './platform'
import { createHash, hkdfSync } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { emptyStore, normalizeStore, type PasswordStore } from '../shared/passwords'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import { cryptoBackend } from './vault/cryptoBackend'
import { getVaultKey, lockConfigured } from './security'
import { PASSWORDS_FILE, userDir } from './storage'

export type StoreState =
  | { state: 'ok'; store: PasswordStore }
  | { state: 'none' }
  /** Cannot be stored right now: Windows protection is missing, or an app lock exists but is not open. */
  | { state: 'unavailable'; reason: string }
  /** A file exists that this account/lock cannot open. */
  | { state: 'unreadable' }

interface Envelope {
  v: 1
  bound: boolean
  /** Fingerprint of the key the inner layer used (not secret; detects a replaced lock). */
  fp?: string
  data: string
}

const file = (): string => path.join(userDir(), PASSWORDS_FILE)
const derive = (key: BufferKey, info: string): Buffer =>
  Buffer.isBuffer(key) ? Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), info, 32)) : cryptoBackend.derive(key, Buffer.alloc(0), info, 32)
const fingerprint = (key: BufferKey): string => createHash('sha256').update(derive(key, 'mm-browser-passwords-fp-v1')).digest('hex').slice(0, 16)

/** Whether passwords can be stored now, and why not. */
export function storeAvailability(): { ok: true } | { ok: false; reason: string } {
  const problem = sealerProblem()
  if (problem) return { ok: false, reason: problem }
  if (lockConfigured() && !getVaultKey()) return { ok: false, reason: 'Unlock the app to use saved passwords.' }
  return { ok: true }
}

export async function readStore(): Promise<StoreState> {
  const avail = storeAvailability()
  if (!avail.ok) return { state: 'unavailable', reason: avail.reason }
  if (!existsSync(file())) return { state: 'none' }
  try {
    const env = JSON.parse(await readFile(file(), 'utf8')) as Envelope
    if (env.v !== 1 || typeof env.data !== 'string') return { state: 'unreadable' }
    const inner = Buffer.from(unsealText(Buffer.from(env.data, 'base64')), 'base64')
    const key = getVaultKey()
    let json: Buffer
    if (env.bound) {
      if (!key || env.fp !== fingerprint(key)) return { state: 'unreadable' }
      json = decryptBuffer(derive(key, 'mm-browser-passwords-v1'), inner)
    } else json = inner
    const store = normalizeStore(JSON.parse(json.toString('utf8')))
    // A store saved before a lock existed becomes bound the first time it is read with the lock open.
    if (key && !env.bound) await writeStore(store).catch(() => {})
    return { state: 'ok', store }
  } catch {
    return { state: 'unreadable' }
  }
}

/** Seals and writes the store (atomically). Refuses while the app is locked or the old file cannot be opened. */
export async function writeStore(store: PasswordStore, bind = true): Promise<void> {
  const avail = storeAvailability()
  if (!avail.ok) throw new Error(avail.reason)
  const key = bind ? getVaultKey() : null
  const json = Buffer.from(JSON.stringify(store), 'utf8')
  const inner = key ? encryptBuffer(derive(key, 'mm-browser-passwords-v1'), json) : json
  const env: Envelope = { v: 1, bound: !!key, ...(key ? { fp: fingerprint(key) } : {}), data: sealText(inner.toString('base64')).toString('base64') }
  await writeAtomic(file(), JSON.stringify(env))
}

/** Reads, changes and writes in one step; refuses when the existing file is unreadable (never overwrites it). */
export async function updateStore(change: (s: PasswordStore) => PasswordStore): Promise<PasswordStore> {
  const cur = await readStore()
  if (cur.state === 'unavailable') throw new Error(cur.reason)
  if (cur.state === 'unreadable') throw new Error('The saved passwords cannot be opened with this Windows account or lock. Reset them in Browser settings to start again.')
  const next = change(cur.state === 'ok' ? cur.store : emptyStore())
  await writeStore(next)
  return next
}

/** The app lock is being removed (its key will be destroyed): rewrite the store sealed by Windows only. */
export async function unbindStore(): Promise<void> {
  const cur = await readStore()
  if (cur.state === 'ok') await writeStore(cur.store, false)
}

/** Deletes the file (explicit user reset, or "delete all"). */
export const removeStore = (): Promise<void> => rm(file(), { force: true })
