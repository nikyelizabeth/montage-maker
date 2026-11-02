import { app } from 'electron'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import {
  generateDataKey,
  generateRecoveryKey,
  normalizeAnswers,
  normalizeRecoveryKey,
  unwrapKey,
  wrapKey,
  type WrappedKey
} from './crypto'
import {
  DEFAULT_RETRY_POLICY,
  type LockMode,
  type RetryPolicy,
  type SecurityOptions,
  type SecurityResult,
  type SecurityState,
  type UnlockMethod,
  type UnlockResult,
  type WipeScope
} from '../shared/types'
import { backupPath, loadVault, saveVault } from './vaultFile'

interface VaultFile {
  version: 2
  mode: LockMode
  wraps: Partial<Record<UnlockMethod, WrappedKey>>
  questions: string[]
  options: SecurityOptions
  policy: RetryPolicy
  failures: number
  lockedOut: boolean
  encrypted: boolean
}

/** Version 1 lock file: a salted scrypt hash of the PIN or password. */
interface LegacyFile extends SecurityOptions {
  mode: LockMode
  salt: string
  hash: string
}

export interface SecurityHooks {
  onChange: (s: SecurityState) => void
  onWipe: (scope: WipeScope) => Promise<void>
  encryptAll: (key: Buffer) => Promise<void>
  decryptAll: (key: Buffer) => Promise<void>
  /** Called while the key is still held, before it is dropped (windows other than the editor close here). */
  beforeLock?: () => void
  /** The PIN/password lock is about to be removed (its key is destroyed): re-seal anything bound to the key. */
  beforeLockRemoved?: () => Promise<void>
}

const FREE_ATTEMPTS = 5
const BASE_DELAY_MS = 30_000
const BACKUP_FREE_ATTEMPTS = 3

const vaultFile = (): string => path.join(app.getPath('userData'), 'vault.json')
const legacyFile = (): string => path.join(app.getPath('userData'), 'security.json')

const emptyVault = (options?: SecurityOptions): VaultFile => ({
  version: 2,
  mode: 'off',
  wraps: {},
  questions: [],
  options: options ?? { lockOnMinimize: false, idleMinutes: 0 },
  policy: { ...DEFAULT_RETRY_POLICY },
  failures: 0,
  lockedOut: false,
  encrypted: false
})

let vault: VaultFile = emptyVault()
let legacy: LegacyFile | null = null
let hooks: SecurityHooks | null = null
let dataKey: Buffer | null = null
let locked = false
let needsNewSecret = false
let blockedUntil = 0
let backupFailures = 0
let backupBlockedUntil = 0
let lastActivity = Date.now()
/** vault.json and its backup exist but neither can be read: the app stays locked (never "no lock"). */
let damaged = false

const DAMAGED_MESSAGE =
  'The app lock file (vault.json) is damaged and its backup copy can’t be read, so Montage Maker stays locked. Restore vault.json from a backup of your Montage Maker data folder.'

const hasLock = (): boolean => vault.mode !== 'off' || (legacy?.mode ?? 'off') !== 'off'

async function persist(): Promise<void> {
  // A damaged vault is left as it is on disk, for repair; it is never overwritten with a stand-in.
  if (damaged) throw new Error(DAMAGED_MESSAGE)
  await saveVault(vaultFile(), JSON.stringify(vault, null, 2))
}

function emit(): void {
  hooks?.onChange(getSecurityState())
}

function forgetKey(): void {
  dataKey?.fill(0)
  dataKey = null
}

export function initSecurity(h: SecurityHooks): void {
  hooks = h
  const found = loadVault(vaultFile())
  if (found.kind === 'ok') {
    const loaded = found.value as Partial<VaultFile>
    vault = { ...emptyVault(), ...loaded, policy: { ...DEFAULT_RETRY_POLICY, ...(loaded.policy ?? {}) } }
  } else if (found.kind === 'damaged') {
    // Unknown lock: treat it as a locked, encrypted vault that no secret opens until the file is repaired.
    damaged = true
    vault = { ...emptyVault(), mode: 'password', encrypted: true }
  } else {
    try {
      const old = JSON.parse(readFileSync(legacyFile(), 'utf8')) as LegacyFile
      if (old.mode !== 'off') legacy = old
      vault = emptyVault({ lockOnMinimize: !!old.lockOnMinimize, idleMinutes: old.idleMinutes || 0 })
    } catch {
      // No lock configured yet.
    }
  }
  locked = hasLock()
  setInterval(() => {
    const idle = vault.options.idleMinutes
    if (!locked && hasLock() && idle > 0 && Date.now() - lastActivity > idle * 60_000) lock()
  }, 5_000)
}

export function getSecurityState(): SecurityState {
  const max = vault.policy.maxAttempts
  return {
    mode: legacy?.mode ?? vault.mode,
    lockOnMinimize: vault.options.lockOnMinimize,
    idleMinutes: vault.options.idleMinutes,
    locked,
    needsNewSecret,
    hasMaster: !!vault.wraps.master,
    hasRecoveryKey: !!vault.wraps.recovery,
    questions: vault.wraps.questions ? vault.questions : [],
    attemptsLeft: max > 0 ? Math.max(0, max - vault.failures) : null,
    lockedOut: vault.lockedOut,
    encrypted: vault.encrypted,
    policy: vault.policy
  }
}

/** True while locked, or while a new PIN/password must still be chosen after recovery. */
export const isLocked = (): boolean => locked || needsNewSecret

export const isEncrypted = (): boolean => vault.encrypted

/** The data key, only while unlocked and only when encryption is on. */
export const getDataKey = (): Buffer | null => (vault.encrypted && !locked ? dataKey : null)

/** The app lock's key for things bound to it (saved passwords): only while a lock exists, is open and has a real secret. */
export const getVaultKey = (): Buffer | null => (hasLock() && !locked && !needsNewSecret ? dataKey : null)

export const lockOnMinimizeEnabled = (): boolean => vault.options.lockOnMinimize

export function lock(): void {
  if (!hasLock() || locked) return
  locked = true
  hooks?.beforeLock?.()
  forgetKey()
  emit()
}

export function noteActivity(): void {
  lastActivity = Date.now()
}

export const lastActivityAt = (): number => lastActivity

function succeed(key: Buffer, viaBackup: boolean): void {
  dataKey = key
  locked = false
  needsNewSecret = viaBackup
  lastActivity = Date.now()
  blockedUntil = 0
  backupFailures = 0
}

function legacyMatches(secret: string): boolean {
  if (!legacy) return false
  const a = scryptSync(secret, legacy.salt, 32)
  const b = Buffer.from(legacy.hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

async function primaryFailure(): Promise<UnlockResult> {
  vault.failures++
  const { maxAttempts, action, wipeScope } = vault.policy
  const now = Date.now()

  if (maxAttempts > 0 && vault.failures >= maxAttempts) {
    if (action === 'wipe') {
      await hooks?.onWipe(wipeScope)
      return { ok: false, error: 'Data erased.' }
    }
    if (action === 'master') {
      vault.lockedOut = true
      await persist()
      emit()
      return { ok: false, lockedOut: true, attemptsLeft: 0 }
    }
    blockedUntil = now + BASE_DELAY_MS * 2 ** (vault.failures - maxAttempts)
  } else if (maxAttempts === 0 && vault.failures >= FREE_ATTEMPTS) {
    blockedUntil = now + BASE_DELAY_MS * 2 ** (vault.failures - FREE_ATTEMPTS)
  }
  await persist()
  emit()
  const attemptsLeft = maxAttempts > 0 ? Math.max(0, maxAttempts - vault.failures) : null
  return blockedUntil > now
    ? { ok: false, attemptsLeft, retryIn: Math.ceil((blockedUntil - now) / 1000) }
    : { ok: false, attemptsLeft }
}

export async function unlock(method: UnlockMethod, secret: string | string[]): Promise<UnlockResult> {
  if (!locked) return { ok: true }
  if (damaged) return { ok: false, error: DAMAGED_MESSAGE }
  const now = Date.now()
  const isBackup = method === 'master' || method === 'recovery'

  if (isBackup) {
    if (now < backupBlockedUntil) return { ok: false, retryIn: Math.ceil((backupBlockedUntil - now) / 1000) }
    const wrap = vault.wraps[method]
    const text = method === 'recovery' ? normalizeRecoveryKey(String(secret)) : String(secret)
    const key = wrap && text ? unwrapKey(text, wrap) : null
    if (!key) {
      backupFailures++
      if (backupFailures >= BACKUP_FREE_ATTEMPTS) {
        backupBlockedUntil = now + BASE_DELAY_MS * 2 ** (backupFailures - BACKUP_FREE_ATTEMPTS)
        return { ok: false, retryIn: Math.ceil((backupBlockedUntil - now) / 1000) }
      }
      return { ok: false, error: method === 'recovery' && !text ? 'That is not a valid recovery key.' : undefined }
    }
    vault.failures = 0
    vault.lockedOut = false
    await persist()
    succeed(key, true)
    emit()
    return { ok: true }
  }

  if (vault.lockedOut) return { ok: false, lockedOut: true, attemptsLeft: 0 }
  if (now < blockedUntil) return { ok: false, retryIn: Math.ceil((blockedUntil - now) / 1000) }

  if (method === 'primary' && legacy) {
    if (!legacyMatches(String(secret))) return primaryFailure()
    const key = generateDataKey()
    vault.mode = legacy.mode
    vault.wraps.primary = wrapKey(String(secret), key, legacy.mode === 'pin')
    vault.failures = 0
    legacy = null
    await persist()
    await rm(legacyFile(), { force: true })
    succeed(key, false)
    emit()
    return { ok: true }
  }

  const wrap = vault.wraps[method]
  const text = method === 'questions' ? normalizeAnswers(Array.isArray(secret) ? secret : [String(secret)]) : String(secret)
  const key = wrap ? unwrapKey(text, wrap) : null
  if (!key) return primaryFailure()
  vault.failures = 0
  await persist()
  succeed(key, method === 'questions')
  emit()
  return { ok: true }
}

/**
 * Settings changes need the current PIN/password or the master password
 * (only the master password when the policy says so).
 */
function authorize(auth: string): boolean {
  if (!hasLock() || !dataKey) return !hasLock()
  const tryWrap = (m: UnlockMethod): boolean => {
    const w = vault.wraps[m]
    const key = w ? unwrapKey(auth, w) : null
    return !!key && key.equals(dataKey!)
  }
  if (vault.policy.requireMasterForSettings && vault.wraps.master) return tryWrap('master')
  return tryWrap('primary') || tryWrap('master')
}

const denied = (): SecurityResult => ({
  ok: false,
  error:
    vault.policy.requireMasterForSettings && vault.wraps.master
      ? 'Enter your master password to change security settings.'
      : 'Enter your current PIN/password (or master password) to confirm.'
})

export async function setPrimary(auth: string, mode: LockMode, secret: string): Promise<SecurityResult> {
  if (locked) return { ok: false, error: 'Unlock the app first.' }
  const resetting = needsNewSecret
  if (!resetting && !authorize(auth)) return denied()
  if (mode === 'pin' && !/^\d{4}$/.test(secret)) return { ok: false, error: 'PIN must be exactly 4 digits.' }
  if (mode === 'password' && secret.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' }

  if (mode === 'off') {
    if (resetting) return { ok: false, error: 'Choose a new PIN or password.' }
    await hooks?.beforeLockRemoved?.().catch(() => {})
    if (vault.encrypted && dataKey) await hooks?.decryptAll(dataKey)
    vault = emptyVault(vault.options)
    forgetKey()
  } else {
    if (!dataKey) dataKey = generateDataKey()
    vault.mode = mode
    vault.wraps.primary = wrapKey(secret, dataKey, mode === 'pin')
  }
  needsNewSecret = false
  await persist()
  emit()
  return { ok: true }
}

export async function setMaster(auth: string, value: string | null): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
  if (!authorize(auth)) return denied()
  if (value === null) {
    if (vault.policy.action === 'master' && !vault.wraps.recovery) {
      return { ok: false, error: 'The retry limit needs a master password or recovery key. Change it first.' }
    }
    delete vault.wraps.master
  } else {
    if (value.length < 8) return { ok: false, error: 'Master password must be at least 8 characters.' }
    vault.wraps.master = wrapKey(value, dataKey!, false)
  }
  await persist()
  emit()
  return { ok: true }
}

export async function newRecoveryKey(auth: string): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
  if (!authorize(auth)) return denied()
  const key = generateRecoveryKey()
  vault.wraps.recovery = wrapKey(key, dataKey!, false)
  await persist()
  emit()
  return { ok: true, key }
}

export async function removeRecoveryKey(auth: string): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (!authorize(auth)) return denied()
  if (vault.policy.action === 'master' && !vault.wraps.master) {
    return { ok: false, error: 'The retry limit needs a master password or recovery key. Change it first.' }
  }
  delete vault.wraps.recovery
  await persist()
  emit()
  return { ok: true }
}

export async function setQuestions(auth: string, prompts: string[] | null, answers: string[]): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
  if (!authorize(auth)) return denied()
  if (prompts === null) {
    delete vault.wraps.questions
    vault.questions = []
  } else {
    const cleaned = prompts.map((p) => p.trim())
    if (cleaned.length !== 3 || cleaned.some((p) => !p)) return { ok: false, error: 'Choose 3 questions.' }
    if (new Set(cleaned).size !== 3) return { ok: false, error: 'Pick 3 different questions.' }
    if (answers.length !== 3 || answers.some((a) => a.trim().length < 2)) {
      return { ok: false, error: 'Each answer needs at least 2 characters.' }
    }
    vault.questions = cleaned
    vault.wraps.questions = wrapKey(normalizeAnswers(answers), dataKey!, true)
  }
  await persist()
  emit()
  return { ok: true }
}

export async function setOptions(opts: SecurityOptions): Promise<void> {
  if (isLocked()) return
  vault.options = { lockOnMinimize: !!opts.lockOnMinimize, idleMinutes: Math.max(0, Number(opts.idleMinutes) || 0) }
  await persist()
  emit()
}

export async function setPolicy(auth: string, policy: RetryPolicy, confirm: string): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
  if (!authorize(auth)) return denied()
  const next: RetryPolicy = {
    maxAttempts: Math.max(0, Math.floor(Number(policy.maxAttempts) || 0)),
    action: policy.action,
    wipeScope: policy.wipeScope,
    requireMasterForSettings: !!policy.requireMasterForSettings
  }
  if (next.action === 'master' && !vault.wraps.master && !vault.wraps.recovery) {
    return { ok: false, error: 'Set a master password or create a recovery key first.' }
  }
  if (next.requireMasterForSettings && !vault.wraps.master) {
    return { ok: false, error: 'Set a master password first.' }
  }
  const wipesSources = next.action === 'wipe' && next.wipeScope === 'everything'
  const alreadyWiped = vault.policy.action === 'wipe' && vault.policy.wipeScope === 'everything'
  if (wipesSources && !alreadyWiped && confirm !== 'DELETE') {
    return { ok: false, error: 'Type DELETE to confirm erasing your original media.' }
  }
  vault.policy = next
  vault.failures = 0
  await persist()
  emit()
  return { ok: true }
}

export async function setEncrypted(auth: string, on: boolean): Promise<SecurityResult> {
  if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
  if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
  if (!authorize(auth)) return denied()
  if (on === vault.encrypted) return { ok: true }
  if (on) await hooks?.encryptAll(dataKey!)
  else await hooks?.decryptAll(dataKey!)
  vault.encrypted = on
  await persist()
  emit()
  return { ok: true }
}

/** Used by the wipe: removes every way to recover the data key. */
export async function destroyVault(): Promise<void> {
  forgetKey()
  vault = emptyVault()
  legacy = null
  damaged = false
  await rm(backupPath(vaultFile()), { force: true })
  await rm(vaultFile(), { force: true })
  await rm(legacyFile(), { force: true })
}

/** True when a PIN/password lock exists (what the Browser lock and other section locks are built on). */
export const lockConfigured = (): boolean => hasLock()

/**
 * Checks the current PIN/password (or master password) without changing anything: the same check settings changes
 * use. Section locks (Browser) call this to reopen; they have no secret of their own (D4 design §5).
 */
export const verifyAuth = (auth: string): boolean => !locked && authorize(auth)
