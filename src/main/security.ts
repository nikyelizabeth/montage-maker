import { hkdfSync, scryptSync, timingSafeEqual, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  generateDataKey,
  generateRecoveryKey,
  isLegacyWrap,
  normalizeAnswers,
  normalizeRecoveryKey,
  subKey,
  unwrapKey,
  unwrapKeyLease,
  wrapKey,
  wrapKeyWith,
  type BufferKey,
  type WrappedKey
} from './crypto'
import {
  DEFAULT_RETRY_POLICY,
  type LockMode,
  type RetryPolicy,
  type SectionName,
  type SecurityOptions,
  type SecurityResult,
  type SecurityState,
  type UnlockMethod,
  type UnlockResult,
  type WipeScope
} from '../shared/types'
import {
  closeDue,
  LIMIT_DEFAULT,
  LIMIT_MAX,
  MASTER_MIN,
  normalizePasswordAfter,
  normalizeProjectClose,
  passwordDue,
  passwordProblem,
  PASSWORD_AFTER_DEFAULT,
  pinProblem,
  retryDelayMs,
  type PasswordAfter,
  type ProjectClose,
  PROJECT_CLOSE_DEFAULT
} from '../shared/securityPolicy'
import { checkVerifier, makeVerifier, type Verifier } from './kdf'
import { cryptoBackend, type KeyHandle } from './vault/cryptoBackend'

/** Same id as keyring.APP_DOMAIN (not imported: keyring is a heavier module); keyring.handleFor(APP_DOMAIN) shares the slot. */
const APP_KEY_DOMAIN = '0'.repeat(32)
import { nfkcBytes, wipeSecret, type SecretInput } from '../shared/secretBytes'
import { dataDir, now, sealerRefusal } from './platform'
import { flushMidiBeforeRevocation, hasMidiFlusher, revokeMidiNow } from './midiLockFlush'
import {
  addPending,
  append,
  cleanEntry,
  merge,
  readLogFile,
  readPendingFile,
  removeFile,
  sealLog,
  writeLogFile,
  writeSealedLog,
  writePendingFile,
  type LogEntry,
  type LogKind,
  type LogMethod
} from './securityLog'
import { backupPath, loadVault, saveVault, saveVaultFresh, saveVaultSync } from './vaultFile'
import {
  isBackupUnlockMethod,
  lockedOutUnlockResult,
  normalizeUnlockText0,
  primaryDecoyAfterFailureKind,
  retryInSeconds
} from './securityUnlockComplexityHelpers'

const VERSION = 3

interface VaultFile {
  version: number
  mode: LockMode
  wraps: Partial<Record<UnlockMethod, WrappedKey>>
  questions: string[]
  options: SecurityOptions
  policy: RetryPolicy
  failures: number
  lockedOut: boolean
  encrypted: boolean
  /** Epoch ms before which the PIN/password is refused (survives restart). */
  blockedUntil: number
  backup: { failures: number; blockedUntil: number }
  /** The primary wrap sealed under the data key: a successful master/recovery unlock restores a disabled PIN from it. */
  pinEscrow?: string
  access: { passwordAfter: PasswordAfter; lockedAt: number | null; lastPasswordAt: number | null }
  projectClose: ProjectClose
  sections: Record<SectionName, boolean>
  alert: { count: number; lastAt: number; lastMethod: string } | null
  decoy: { primary?: Verifier; password?: Verifier }
  /** Number of digits of the primary PIN (never the PIN): lets the keypad unlock by itself once complete. Missing on older vaults
   * until the next successful PIN unlock. */
  pinLength?: number
  /** Number of digits of the decoy PIN; the length is only shown when it equals pinLength (the decoy stays indistinguishable). */
  decoyPinLength?: number
}

const validPinLength = (n: unknown): number | undefined => (Number.isInteger(n) && (n as number) >= 4 && (n as number) <= 8 ? (n as number) : undefined)

/** The PIN length the lock screen may use: PIN mode, a valid stored length, and no decoy PIN of another (or unknown) length. */
function exposedPinLength(): number | undefined {
  if (legacy || vault.mode !== 'pin') return undefined
  const n = validPinLength(vault.pinLength)
  if (n === undefined) return undefined
  if (vault.decoy.primary && validPinLength(vault.decoyPinLength) !== n) return undefined
  return n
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
  encryptAll: (key: BufferKey) => Promise<void>
  decryptAll: (key: BufferKey) => Promise<void>
  /** Ordinary access is already denied. Trusted main may synchronously copy this borrowed key only
   * for the existing recording writer's final encrypted flush; it is zeroed immediately after this hook.
   * Never expose it to IPC, retain the reference, or use it to start work/unlock another domain. */
  beforeLock?: (recordingFlushKey: BufferKey | null) => void
  /** The PIN/password lock is about to be removed (its key is destroyed): re-seal anything bound to the key. */
  beforeLockRemoved?: () => Promise<void>
  /** A decoy session starts or ends: the window must start from nothing (its memory may hold the other side's data). */
  onDecoyChange?: () => void
}

const FREE_ATTEMPTS = 5
const BACKUP_FREE_ATTEMPTS = 3
const AUTH_FREE_ATTEMPTS = 5

const vaultFile = (): string => path.join(dataDir(), 'vault.json')
const legacyFile = (): string => path.join(dataDir(), 'security.json')
const preFile = (): string => path.join(dataDir(), 'vault.pre-argon2.json')
const logFile = (): string => path.join(dataDir(), 'security-log.bin')
const pendingFile = (): string => path.join(dataDir(), 'security-pending.bin')

const emptyVault = (options?: SecurityOptions): VaultFile => ({
  version: VERSION,
  mode: 'off',
  wraps: {},
  questions: [],
  options: options ?? { lockOnMinimize: false, idleMinutes: 0 },
  policy: { ...DEFAULT_RETRY_POLICY },
  failures: 0,
  lockedOut: false,
  encrypted: false,
  blockedUntil: 0,
  backup: { failures: 0, blockedUntil: 0 },
  access: { passwordAfter: PASSWORD_AFTER_DEFAULT, lockedAt: null, lastPasswordAt: null },
  projectClose: { ...PROJECT_CLOSE_DEFAULT },
  sections: { library: false, jobs: false },
  alert: null,
  decoy: {}
})

let vault: VaultFile = emptyVault()
let legacy: LegacyFile | null = null
let hooks: SecurityHooks | null = null
/** Raw data key: JS backend only. Under the key vault this stays null and `dataHandle` is used instead (migration in progress, SEC-key-vault cp2f (a)). */
let dataKey: Buffer | null = null
/** Opaque vault handle for the data key; null on the JS path. */
let dataHandle: KeyHandle | null = null
/** True while an unlocked data key exists, in either representation. */
const keyLive = (): boolean => dataKey !== null || dataHandle !== null
/** The live data key in whichever form exists (raw Buffer on the JS path, opaque handle under the vault). */
const liveKey = (): BufferKey | null => dataKey ?? dataHandle
/** A fresh wrap of the live data key under `secret`: raw key on the JS path, KDF + seal inside the backend for a handle. */
async function wrapLive(secret: SecretInput, seal: boolean, method: string): Promise<WrappedKey> {
  if (dataKey) return wrapKey(secret, dataKey, seal, method)
  if (dataHandle) return wrapKeyWith(secret, dataHandle, seal, method)
  throw new Error('Unlock the app first.')
}
/**
 * Opens a wrap into the live-key representation: a lease handle under the app domain when the vault backend is selected
 * (KDF and unwrap inside mm-vault, no raw key here), else the raw key. Null on a wrong secret.
 */
const unwrapLive = (secret: SecretInput, w: WrappedKey, method: string): Promise<BufferKey | null> =>
  cryptoBackend.name === 'vault' ? unwrapKeyLease(secret, w, method, APP_KEY_DOMAIN) : unwrapKey(secret, w, method)
/** Drops a key from `unwrapLive` that is not (or no longer) the live key. */
function discard(k: BufferKey | null): void {
  if (!k) return
  if (Buffer.isBuffer(k)) k.fill(0)
  else cryptoBackend.release(k)
}
const SAME_SALT = Buffer.alloc(32)
/**
 * True when `raw` (a freshly unwrapped key) equals the live data key. Raw path: constant-time compare. Handle path: the
 * live key never leaves the backend, so both sides are compared as HKDF fingerprints ('mm-keyring-same-v1', same as keyring.ts).
 */
function sameAsLive(raw: BufferKey): boolean {
  if (dataKey && Buffer.isBuffer(raw)) return raw.length === dataKey.length && timingSafeEqual(raw, dataKey)
  if (!dataHandle) return false
  let fp: Buffer | null = null
  let mine: Buffer | null = null
  try {
    fp = cryptoBackend.derive(dataHandle, SAME_SALT, 'mm-keyring-same-v1', 32)
    mine = Buffer.isBuffer(raw)
      ? Buffer.from(hkdfSync('sha256', raw, SAME_SALT, 'mm-keyring-same-v1', 32))
      : cryptoBackend.derive(raw, SAME_SALT, 'mm-keyring-same-v1', 32)
    return timingSafeEqual(fp, mine)
  } catch {
    return false
  } finally {
    fp?.fill(0)
    mine?.fill(0)
  }
}
let locked = false
let needsNewSecret = false
/** A decoy session: the real key is never held; windows see a blank, neutral workspace. */
let decoy = false
/** Counts locks, so an unlock that was still working when one arrived does not leave the app open. */
let lockSeq = 0
let unlockSeq = 0
/** Changes on every lock and every unlock: a MIDI take granted in one epoch fails closed in any other (DAW-D3). */
export const lockEpoch = (): number => lockSeq + unlockSeq
let lastActivity = now()
/** In-session checks (Security page, section locks, Browser reveal) have their own delay and never disable the PIN or wipe. */
let authFailures = 0
let authBlockedUntil = 0
let closeNow = false
let sessionAlert: VaultFile['alert'] = null
const sectionOpen = new Set<SectionName>()
let log: LogEntry[] = []
/** vault.json and its backup exist but neither can be read: the app stays locked (never "no lock"). */
let damaged = false
let damagedMessage = ''

const DAMAGED_MESSAGE =
  'The app lock file (vault.json) is damaged and its backup copy can’t be read, so Montage Maker stays locked. Restore vault.json from a backup of your Montage Maker data folder.'
const NEWER_MESSAGE =
  'The app lock file (vault.json) was written by a newer version of Montage Maker, so this version can’t open it and stays locked. Install the newer version again; the file has not been changed.'

const hasLock = (): boolean => vault.mode !== 'off' || (legacy?.mode ?? 'off') !== 'off'
const hasBackupWay = (): boolean => !!(vault.wraps.master || vault.wraps.recovery || vault.wraps.questions)
const hasPassword = (): boolean => !!vault.wraps.master

/** Every change to the vault and its counters runs one after another. */
let chain: Promise<unknown> = Promise.resolve()
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn)
  chain = next.catch(() => {})
  return next
}

async function persist(fresh = false): Promise<void> {
  // A damaged vault is left as it is on disk, for repair; it is never overwritten with a stand-in.
  if (damaged) throw new Error(damagedMessage)
  vault.version = VERSION
  const text = JSON.stringify(vault, null, 2)
  await (fresh ? saveVaultFresh(vaultFile(), text) : saveVault(vaultFile(), text))
}

/** The state windows get. A decoy session is shown as an ordinary unlocked app with nothing of the real settings. */
function stateOf(): SecurityState {
  const max = vault.policy.maxAttempts
  const t = now()
  const base: SecurityState = {
    mode: legacy?.mode ?? vault.mode,
    lockOnMinimize: vault.options.lockOnMinimize,
    idleMinutes: vault.options.idleMinutes,
    autoUnlockPin: vault.options.autoUnlockPin !== false,
    shuffleKeypad: !!vault.options.shuffleKeypad,
    protectedClipboardClearSeconds:
      typeof vault.options.protectedClipboardClearSeconds === 'number' ? vault.options.protectedClipboardClearSeconds : 60,
    blockProtectedCopy: !!vault.options.blockProtectedCopy,
    hideFromCapture: vault.options.hideFromCapture !== false,
    hideProtectedFromCapture: !!vault.options.hideProtectedFromCapture,
    pinLength: exposedPinLength(),
    locked,
    needsNewSecret,
    hasMaster: !!vault.wraps.master,
    hasRecoveryKey: !!vault.wraps.recovery,
    questions: vault.wraps.questions ? vault.questions : [],
    attemptsLeft: max > 0 ? Math.max(0, max - vault.failures) : null,
    lockedOut: vault.lockedOut,
    encrypted: vault.encrypted,
    policy: vault.policy,
    pinDisabled: vault.lockedOut && !vault.wraps.primary,
    passwordRequired: pinRefused(t),
    passwordAfter: vault.access.passwordAfter,
    projectClose: vault.projectClose,
    sections: {
      library: { on: vault.sections.library, open: sectionOpen.has('library') },
      jobs: { on: vault.sections.jobs, open: sectionOpen.has('jobs') }
    },
    alert: sessionAlert,
    closeProject: closeNow,
    decoy: false,
    hasDecoy: { primary: !!vault.decoy.primary, password: !!vault.decoy.password },
    kdf: Object.fromEntries((Object.keys(vault.wraps) as UnlockMethod[]).map((m) => [m, isLegacyWrap(vault.wraps[m]!) ? 'scrypt' : 'argon2id']))
  }
  if (!decoy) return base
  return {
    mode: base.mode === 'off' ? 'pin' : base.mode,
    lockOnMinimize: base.lockOnMinimize,
    idleMinutes: base.idleMinutes,
    autoUnlockPin: base.autoUnlockPin,
    shuffleKeypad: base.shuffleKeypad,
    protectedClipboardClearSeconds: base.protectedClipboardClearSeconds,
    blockProtectedCopy: false,
    hideFromCapture: base.hideFromCapture,
    hideProtectedFromCapture: false,
    pinLength: base.pinLength,
    locked: false,
    needsNewSecret: false,
    hasMaster: false,
    hasRecoveryKey: false,
    questions: [],
    attemptsLeft: null,
    lockedOut: false,
    encrypted: false,
    policy: { ...DEFAULT_RETRY_POLICY },
    pinDisabled: false,
    passwordRequired: false,
    passwordAfter: 'never',
    projectClose: { ...PROJECT_CLOSE_DEFAULT },
    sections: { library: { on: false, open: true }, jobs: { on: false, open: true } },
    alert: null,
    closeProject: false,
    decoy: true,
    hasDecoy: { primary: false, password: false },
    kdf: {}
  }
}

/** A PIN is refused (not counted) while the password rule is due. */
function pinRefused(t: number): boolean {
  return locked && !decoy && vault.mode === 'pin' && hasPassword() && !!vault.wraps.primary && passwordDue(vault.access.passwordAfter, vault.access.lockedAt, t)
}

function emit(): void {
  hooks?.onChange(stateOf())
}

/** Long jobs get their own copy of the key: locking zeroes the live one, and a half-finished encryption must not continue with zeros. */
async function withKeyCopy(key: BufferKey, fn: (k: BufferKey) => Promise<void> | undefined): Promise<void> {
  // A handle gets its own lease (released here, survives a lock's revoke); the raw key never leaves the vault.
  const copy: BufferKey = Buffer.isBuffer(key) ? Buffer.from(key) : cryptoBackend.lease(key)
  try {
    await fn(copy)
  } finally {
    if (Buffer.isBuffer(copy)) copy.fill(0)
    else cryptoBackend.release(copy)
  }
}

function forgetKey(): void {
  cryptoBackend.revoke(APP_KEY_DOMAIN)
  if (dataHandle) cryptoBackend.release(dataHandle)
  dataKey?.fill(0)
  dataKey = null
  dataHandle = null
}

export function initSecurity(h: SecurityHooks): void {
  hooks = h
  const found = loadVault(vaultFile())
  if (found.kind === 'ok') {
    const loaded = found.value as Partial<VaultFile>
    if (typeof loaded.version === 'number' && loaded.version > VERSION) {
      damaged = true
      damagedMessage = NEWER_MESSAGE
      vault = { ...emptyVault(), mode: 'password', encrypted: true }
    } else {
      const base = emptyVault()
      vault = {
        ...base,
        ...loaded,
        policy: { ...DEFAULT_RETRY_POLICY, ...(loaded.policy ?? {}) },
        backup: { ...base.backup, ...(loaded.backup ?? {}) },
        access: { ...base.access, ...(loaded.access ?? {}), passwordAfter: normalizePasswordAfter(loaded.access?.passwordAfter) },
        projectClose: normalizeProjectClose(loaded.projectClose),
        sections: { ...base.sections, ...(loaded.sections ?? {}) },
        decoy: { ...(loaded.decoy ?? {}) }
      }
      // A vault from before D10 has no lock time: the password clock starts at the first run of this version.
      if (!loaded.access) vault.access.lockedAt = now()
      // A delay read from the file never exceeds the longest this version would set (a clock set back must not lock for years).
      const t = now()
      if (vault.blockedUntil > t + retryDelayMs(40, 0)) vault.blockedUntil = t + retryDelayMs(40, 0)
      if (vault.backup.blockedUntil > t + retryDelayMs(40, 0)) vault.backup.blockedUntil = t + retryDelayMs(40, 0)
    }
  } else if (found.kind === 'damaged') {
    // Unknown lock: treat it as a locked, encrypted vault that no secret opens until the file is repaired.
    damaged = true
    damagedMessage = DAMAGED_MESSAGE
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
  idleTimer = setInterval(() => {
    const idle = vault.options.idleMinutes
    if (!locked && hasLock() && idle > 0 && now() - lastActivity > idle * 60_000) void lockAfterFlush('auto-lock')
  }, 5_000)
  idleTimer.unref?.()
}

let idleTimer: ReturnType<typeof setInterval> | null = null

export function getSecurityState(): SecurityState {
  return stateOf()
}

/** True while locked (also in a decoy session, which holds no real key), or while a new PIN/password must still be chosen after recovery. */
export const isLocked = (): boolean => locked || needsNewSecret

/** A decoy session is running: real data stays locked, windows show a blank workspace. */
export const inDecoy = (): boolean => decoy

export const isEncrypted = (): boolean => vault.encrypted

/** The data key, only while unlocked and only when encryption is on. */
export const getDataKey = (): Buffer | null => (vault.encrypted && !locked ? dataKey : null)

/** Opaque handle for the data key (same availability as getDataKey); revoked when the key is forgotten. */
export const getDataKeyHandle = (): KeyHandle | null => {
  if (dataHandle) return vault.encrypted && !locked ? dataHandle : null
  const k = getDataKey()
  return k ? cryptoBackend.adopt(APP_KEY_DOMAIN, k) : null
}

/** The app lock's key for things bound to it (saved passwords): only while a lock exists, is open and has a real secret. */
export const getVaultKey = (): BufferKey | null => (hasLock() && !locked && !needsNewSecret ? liveKey() : null)

/** The data key as a Buffer (JS path) or the vault handle, same availability as getDataKey; for the keyring's app-domain source. */
export const getDataKeyLive = (): BufferKey | null => (vault.encrypted && !locked ? liveKey() : null)

export const lockOnMinimizeEnabled = (): boolean => vault.options.lockOnMinimize

export function lock(why: 'lock' | 'auto-lock' | 'sleep-lock' = 'lock'): void {
  if (!hasLock()) return
  if (locked) {
    // Leaving a decoy session is a lock: it returns to the lock screen and holds nothing.
    if (decoy) {
      decoy = false
      hooks?.onDecoyChange?.()
      emit()
    }
    return
  }
  lockSeq++
  logEvent(why)
  locked = true
  revokeMidiNow() // synchronous fail-closed: any immediate lock stops MIDI sealing before the key goes (Option A, no flush here)
  try { hooks?.beforeLock?.(liveKey()) }
  finally {
    // A failing trusted cleanup hook must not retain the borrowed/live key or skip locked-state delivery.
    forgetKey()
    sectionOpen.clear()
    closeNow = false
    sessionAlert = null
    vault.access.lockedAt = now()
    void serial(() => persist()).catch(() => {})
    emit()
  }
}

let pendingLock: Promise<void> | null = null
/** Intentional lock (lock button, idle auto-lock): bounded MIDI flush (<= 250 ms) while the key is still held, then lock().
 * Single flight; with no MIDI take running it locks synchronously exactly like lock(). Crash/sleep paths call lock() directly. */
export function lockAfterFlush(why: 'lock' | 'auto-lock' = 'lock'): Promise<void> {
  if (pendingLock) return pendingLock
  if (!hasMidiFlusher() || !hasLock() || locked) { lock(why); return Promise.resolve() }
  pendingLock = flushMidiBeforeRevocation().then(() => undefined, () => undefined).finally(() => { pendingLock = null; lock(why) })
  return pendingLock
}

export function noteActivity(): void {
  lastActivity = now()
}

export const lastActivityAt = (): number => lastActivity

/** The app is quitting while unlocked: the time it stopped counts as the time it was locked. Atomic and synchronous. */
export function markExit(): void {
  if (!hasLock() || damaged || locked) return
  try {
    vault.access.lockedAt = now()
    vault.version = VERSION
    saveVaultSync(vaultFile(), JSON.stringify(vault, null, 2))
  } catch {
    // lockedAt stays as it was; a missing or stale value means "password required", the safe side.
  }
}

// --- security log -------------------------------------------------------------------------------------------------

/** Records an event. While a real key is held it goes straight into the encrypted log; otherwise to the sealed pending list. */
export function logSecurityEvent(kind: LogKind, method?: LogMethod, detail?: string): void {
  if (!hasLock() || damaged || decoy && kind !== 'decoy-used') return
  logEvent(kind, method, detail)
}

function logEvent(kind: LogKind, method?: LogMethod, detail?: string): void {
  const e = cleanEntry({ t: now(), kind, method, detail })
  if (!e) return
  if (keyLive() && !locked) {
    log = append(log, e, e.t)
    if (dataKey) {
      // A copy: the live key is zeroed when the app locks, possibly before this write runs.
      const key = Buffer.from(dataKey)
      void serial(() => writeLogFile(logFile(), key, log)).finally(() => key.fill(0)).catch(() => {})
    } else {
      // Handle: sealed now, while the handle is live (it is revoked on lock); only the ciphertext is written later.
      const sealed = sealLog(dataHandle!, log)
      void serial(() => writeSealedLog(logFile(), sealed)).catch(() => {})
    }
  } else {
    void serial(async () => writePendingFile(pendingFile(), addPending(await readPendingFile(pendingFile()), e))).catch(() => {})
  }
}

/** Pending events (made while locked) join the log at a real unlock. */
async function loadLog(key: BufferKey): Promise<void> {
  try {
    const stored = await readLogFile(logFile(), key)
    const pending = await readPendingFile(pendingFile())
    log = merge(stored, pending, now())
    if (pending.length || stored.length !== log.length) await writeLogFile(logFile(), key, log)
    if (pending.length) await removeFile(pendingFile())
  } catch {
    log = []
  }
}

export function getSecurityLog(auth: SecretInput): Promise<{ ok: boolean; entries?: LogEntry[]; error?: string }> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    return { ok: true, entries: [...log].reverse() }
  })
}

export function clearSecurityLog(auth: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    log = []
    logEvent('log-cleared')
    return { ok: true }
  })
}

export function dismissAlert(): void {
  sessionAlert = null
  emit()
}

export function ackCloseProject(): void {
  closeNow = false
  emit()
}

// --- escrow, migration -------------------------------------------------------------------------------------------

const ESCROW_AAD = Buffer.from('mm:escrow:primary')

function sealEscrow(key: BufferKey, w: WrappedKey): string {
  const k = subKey(key, 'pin-escrow')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', k, iv)
  c.setAAD(ESCROW_AAD)
  const body = Buffer.concat([c.update(Buffer.from(JSON.stringify(w), 'utf8')), c.final()])
  k.fill(0)
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64')
}

function openEscrow(key: BufferKey, text: string): WrappedKey | null {
  try {
    const buf = Buffer.from(text, 'base64')
    const k = subKey(key, 'pin-escrow')
    const d = createDecipheriv('aes-256-gcm', k, buf.subarray(0, 12))
    d.setAAD(ESCROW_AAD)
    d.setAuthTag(buf.subarray(12, 28))
    k.fill(0)
    const w = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8')) as WrappedKey
    return w && typeof w.salt === 'string' && typeof w.iv === 'string' && typeof w.tag === 'string' && typeof w.data === 'string' ? w : null
  } catch {
    return null
  }
}

/** Stores a primary wrap together with its escrow copy. */
function installPrimary(w: WrappedKey): void {
  vault.wraps.primary = w
  const key = liveKey()
  if (key) vault.pinEscrow = sealEscrow(key, w)
}

/** Makes sure the escrow matches the primary wrap (older vaults get one at their first unlock). */
function ensureEscrow(): boolean {
  const w = vault.wraps.primary
  const key = liveKey()
  if (!w || !key) return !!vault.pinEscrow
  const cur = vault.pinEscrow ? openEscrow(key, vault.pinEscrow) : null
  if (!cur || cur.data !== w.data || cur.salt !== w.salt) vault.pinEscrow = sealEscrow(key, w)
  return true
}

/** The vault as it was before the first upgrade, kept (once) until a later unlock proves the new wraps. */
const keepFileBefore = (): Promise<void> => copyFile(vaultFile(), preFile(), constants.COPYFILE_EXCL).catch(() => {})

/**
 * Rewraps one credential with Argon2id when its secret is in hand and the key is open. The new wrap is checked
 * (opens to the same key, survives serialization) and a copy of the vault from before is kept before the file
 * changes; if anything fails the old wrap stays and the caller carries on.
 */
async function upgradeWrap(method: UnlockMethod, secret: SecretInput): Promise<void> {
  const old = vault.wraps[method]
  if (!old || !isLegacyWrap(old) || !keyLive() || damaged) return
  try {
    const seal = (method === 'primary' && vault.mode === 'pin') || method === 'questions'
    const fresh = await wrapLive(secret, seal, method)
    const copy = JSON.parse(JSON.stringify(fresh)) as WrappedKey
    const check = await unwrapLive(secret, copy, method)
    const same = !!check && sameAsLive(check)
    discard(check)
    if (!same) return
    await keepFileBefore()
    if (method === 'primary') installPrimary(copy)
    else vault.wraps[method] = copy
    try {
      await persist()
      logEvent('migrated', method === 'primary' ? (vault.mode === 'pin' ? 'pin' : 'password') : (method as LogMethod))
    } catch {
      vault.wraps[method] = old
      if (method === 'primary') installPrimary(old)
    }
  } catch {
    // The old wrap keeps working; the upgrade is tried again next time.
  }
}

// --- unlocking ---------------------------------------------------------------------------------------------------

function legacyMatches(secret: SecretInput): boolean {
  if (!legacy) return false
  const a = scryptSync(secret, legacy.salt, 32)
  const b = Buffer.from(legacy.hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

const methodOf = (m: UnlockMethod): LogMethod => (m === 'primary' ? (vault.mode === 'password' ? 'password' : 'pin') : m)

/** What the effective limit action is: "master" needs a way back, otherwise it degrades to waiting. */
const effectiveAction = (): RetryPolicy['action'] => (vault.policy.action === 'master' && !hasBackupWay() ? 'wait' : vault.policy.action)

/** A wrong PIN/password at the lock screen (or a decoy match, which counts the same but is not an alert). */
async function primaryFailure(method: UnlockMethod, asDecoy = false): Promise<UnlockResult> {
  vault.failures++
  if (!asDecoy) {
    vault.alert = { count: (vault.alert?.count ?? 0) + 1, lastAt: now(), lastMethod: methodOf(method) }
    logEvent('unlock-failed', methodOf(method))
  }
  const { maxAttempts, wipeScope } = vault.policy
  const action = effectiveAction()
  const t = now()
  let disabled = false

  if (maxAttempts > 0 && vault.failures >= maxAttempts) {
    if (action === 'wipe') {
      await hooks?.onWipe(wipeScope)
      return { ok: false, error: 'Data erased.' }
    }
    if (action === 'master' && vault.wraps.primary && vault.pinEscrow) {
      // The wrap leaves vault.json (and its backup copies) for good; only the escrow, sealed under the key, can bring it back.
      delete vault.wraps.primary
      vault.lockedOut = true
      disabled = true
      logEvent('pin-disabled', methodOf(method))
    } else {
      vault.blockedUntil = t + retryDelayMs(vault.failures, maxAttempts)
    }
  } else if (maxAttempts === 0 && vault.failures >= FREE_ATTEMPTS) {
    vault.blockedUntil = t + retryDelayMs(vault.failures, FREE_ATTEMPTS)
  }
  // The older copies go first (they still hold the PIN wrap), and a failed write must not leave the limit bypassable: the disabled state stays in memory.
  if (disabled) await rm(preFile(), { force: true }).catch(() => {})
  await persist(disabled).catch(() => {})
  emit()
  if (disabled) return { ok: false, lockedOut: true, attemptsLeft: 0 }
  const attemptsLeft = maxAttempts > 0 ? Math.max(0, maxAttempts - vault.failures) : null
  return vault.blockedUntil > t
    ? { ok: false, attemptsLeft, retryIn: Math.ceil((vault.blockedUntil - t) / 1000) }
    : { ok: false, attemptsLeft }
}

async function backupFailure(method: UnlockMethod, text: string): Promise<UnlockResult> {
  vault.backup.failures++
  vault.alert = { count: (vault.alert?.count ?? 0) + 1, lastAt: now(), lastMethod: method }
  logEvent('unlock-failed', method as LogMethod)
  const t = now()
  if (vault.backup.failures >= BACKUP_FREE_ATTEMPTS) vault.backup.blockedUntil = t + retryDelayMs(vault.backup.failures, BACKUP_FREE_ATTEMPTS)
  await persist().catch(() => {})
  const error = method === 'recovery' && !text ? 'That is not a valid recovery key.' : undefined
  return vault.backup.blockedUntil > t ? { ok: false, retryIn: Math.ceil((vault.backup.blockedUntil - t) / 1000), error } : { ok: false, error }
}

/** 4 to 8 ASCII digits, as text or as bytes (no string is made from a byte secret). */
function isPinSecret(secret: SecretInput): boolean {
  if (typeof secret === 'string') return /^\d{4,8}$/.test(secret)
  return secret.length >= 4 && secret.length <= 8 && secret.every((b) => b >= 0x30 && b <= 0x39)
}

/** Common tail of a real unlock. */
async function completeUnlock(key: BufferKey, method: UnlockMethod, secret: SecretInput, wasLegacy: boolean): Promise<void> {
  const t = now()
  const viaBackup = method === 'master' || method === 'recovery'
  if (wasLegacy) await keepFileBefore()
  closeNow = closeDue(vault.projectClose, vault.access.lockedAt, t)
  if (Buffer.isBuffer(key)) dataKey = key
  else dataHandle = key
  locked = false
  unlockSeq++
  needsNewSecret = method === 'recovery' || method === 'questions'
  lastActivity = t
  authFailures = 0
  authBlockedUntil = 0
  sectionOpen.clear()
  // A master or recovery unlock re-enables a PIN/password that was switched off for too many wrong tries.
  if (viaBackup) {
    if (!vault.wraps.primary && vault.pinEscrow) {
      const w = openEscrow(key, vault.pinEscrow)
      if (w) {
        vault.wraps.primary = w
        logEvent('pin-restored')
      }
    }
    if (vault.wraps.primary || !vault.pinEscrow) {
      vault.lockedOut = false
      vault.failures = 0
      vault.blockedUntil = 0
    }
    vault.backup = { failures: 0, blockedUntil: 0 }
    if (method === 'master') vault.access.lastPasswordAt = t
  } else {
    vault.failures = 0
    vault.blockedUntil = 0
    if (vault.mode === 'password') vault.access.lastPasswordAt = t
    // A real PIN unlock records (or corrects) the PIN length for the keypad; wrong tries and decoys never get here.
    if (method === 'primary' && vault.mode === 'pin' && isPinSecret(secret)) vault.pinLength = secret.length
  }
  sessionAlert = vault.alert
  vault.alert = null
  vault.access.lockedAt = null
  ensureEscrow()
  await persist().catch(() => {})
  await loadLog(key)
  logEvent(method === 'recovery' ? 'recovery-used' : 'unlock', methodOf(method))
  await upgradeWrap(method, secret)
  if (!wasLegacy) await rm(preFile(), { force: true }).catch(() => {})
}

function leaveDecoySessionIfNeeded(): void {
  if (!decoy) return
  decoy = false
  hooks?.onDecoyChange?.()
  emit()
}

/** Damaged vault or unavailable sealer: refuse before counting; nothing is changed or deleted. */
function unlockDamagedOrSealerRefusal(): UnlockResult | null {
  if (damaged) return { ok: false, error: damagedMessage }
  const refusal = sealerRefusal()
  return refusal ? { ok: false, error: refusal } : null
}

async function commitSuccessfulUnlock(
  key: BufferKey,
  method: UnlockMethod,
  secret: SecretInput,
  wasLegacy: boolean,
  seq: number
): Promise<UnlockResult> {
  await completeUnlock(key, method, secret, wasLegacy)
  if (seq !== lockSeq) lock()
  emit()
  return { ok: true }
}

async function unlockViaBackup(
  method: 'master' | 'recovery',
  secret: SecretInput | string[],
  seq: number,
  t: number
): Promise<UnlockResult> {
  if (t < vault.backup.blockedUntil) return { ok: false, retryIn: retryInSeconds(vault.backup.blockedUntil, t) }
  const wrap = vault.wraps[method]
  // A master password may arrive as bytes (already NFKC); a recovery key is normalised as text.
  const text: SecretInput = method === 'recovery' ? (normalizeRecoveryKey(String(secret)) ?? '') : typeof secret === 'string' || secret instanceof Uint8Array ? secret : String(secret)
  const present = text.length > 0
  const key = wrap && present ? await unwrapLive(text, wrap, method) : null
  // A decoy password is checked in the same step so a match costs the same time as a miss.
  const isDecoy = method === 'master' && vault.mode === 'pin' ? await checkVerifier(text, 'decoy-password', vault.decoy.password) : false
  if (key && present) return commitSuccessfulUnlock(key, method, text, !!wrap && isLegacyWrap(wrap), seq)
  if (isDecoy) return startDecoy('password')
  return backupFailure(method, typeof text === 'string' ? text : present ? '*' : '')
}

/** `raw` is what was typed, un-normalised (the pre-D10 hash never normalised); `text0` is the NFKC form every newer wrap uses. */
async function unlockViaLegacyPrimary(text0: SecretInput, seq: number, raw: SecretInput = text0): Promise<UnlockResult> {
  if (!legacyMatches(raw)) return primaryFailure('primary')
  // Under the vault the new key is born inside it (a lease handle); the JS path keeps the raw key.
  const key: BufferKey = cryptoBackend.name === 'vault' ? cryptoBackend.generateLease(APP_KEY_DOMAIN) : generateDataKey()
  vault.mode = legacy!.mode
  // The key is live only while the new primary wrap (and its escrow, sealed under the live key) is installed.
  if (Buffer.isBuffer(key)) dataKey = key
  else dataHandle = key
  try {
    installPrimary(Buffer.isBuffer(key) ? await wrapKey(text0, key, legacy!.mode === 'pin', 'primary') : await wrapKeyWith(text0, key, legacy!.mode === 'pin', 'primary'))
  } catch (err) {
    discard(key)
    throw err
  } finally {
    dataKey = null
    dataHandle = null
  }
  vault.failures = 0
  legacy = null
  await persist()
  await rm(legacyFile(), { force: true })
  return commitSuccessfulUnlock(key, 'primary', text0, false, seq)
}

async function unlockViaPrimaryWrap(method: UnlockMethod, text0: SecretInput, seq: number): Promise<UnlockResult> {
  const wrap = vault.wraps[method]
  const key = wrap ? await unwrapLive(text0, wrap, method) : null
  const decoyHit = method === 'primary' ? await checkVerifier(text0, 'decoy-primary', vault.decoy.primary) : false
  if (key) return commitSuccessfulUnlock(key, method, text0, !!wrap && isLegacyWrap(wrap), seq)
  if (decoyHit) {
    // A decoy entry counts like a wrong one (no oracle), but is not reported as a failed attempt.
    const r = await primaryFailure(method, true)
    if (primaryDecoyAfterFailureKind(r) === 'failure') return r
    return startDecoy('primary')
  }
  return primaryFailure(method)
}

/** Named body of the former unlock `serial` anonymous (health id `<anonymous>#22`). */
async function runUnlock(method: UnlockMethod, secret: SecretInput | string[]): Promise<UnlockResult> {
  // Bytes are kept as bytes for a PIN/password and a master password; any other method needs text (answers, recovery key).
  const bytes = secret instanceof Uint8Array && (method === 'primary' || method === 'master') ? secret : null
  const norm = bytes ? nfkcBytes(bytes) : null
  try {
    return await runUnlockWith(method, bytes ? norm! : secret instanceof Uint8Array ? new TextDecoder().decode(secret) : secret, bytes)
  } finally {
    // `bytes` itself is wiped by unlock(); `norm` is a separate copy only when the input was not ASCII.
    if (norm && norm !== bytes) wipeSecret(norm)
  }
}

async function runUnlockWith(method: UnlockMethod, secret: SecretInput | string[], raw: Uint8Array | null): Promise<UnlockResult> {
  leaveDecoySessionIfNeeded()
  if (!locked) return { ok: true }
  const early = unlockDamagedOrSealerRefusal()
  if (early) return early
  const seq = lockSeq
  const t = now()
  const text0: SecretInput = secret instanceof Uint8Array ? secret : normalizeUnlockText0(method, secret)

  if (isBackupUnlockMethod(method)) return unlockViaBackup(method, secret, seq, t)

  if (vault.lockedOut) return lockedOutUnlockResult()
  if (t < vault.blockedUntil) return { ok: false, retryIn: retryInSeconds(vault.blockedUntil, t) }
  // The password is due: any PIN (real or decoy) gets the same refusal, uncounted.
  if (method === 'primary' && pinRefused(t)) return { ok: false, passwordRequired: true }

  if (method === 'primary' && legacy) return unlockViaLegacyPrimary(text0, seq, raw ?? text0)
  return unlockViaPrimaryWrap(method, text0, seq)
}

/**
 * `secret` may be a Uint8Array (raw UTF-8 as typed, from the renderer): it is wiped here when the attempt is finished,
 * whatever the outcome. Strings still work (tests, other callers) but cannot be wiped.
 */
export async function unlock(method: UnlockMethod, secret: SecretInput | string[]): Promise<UnlockResult> {
  try {
    return await serial(() => runUnlock(method, secret))
  } finally {
    if (secret instanceof Uint8Array) wipeSecret(secret)
  }
}

async function startDecoy(which: 'primary' | 'password'): Promise<UnlockResult> {
  void which
  decoy = true
  logEvent('decoy-used')
  hooks?.onDecoyChange?.()
  emit()
  return { ok: true }
}

// --- checks inside an unlocked session ---------------------------------------------------------------------------

type AuthResult = { ok: true } | { ok: false; retryIn?: number }

/**
 * Settings changes need the current PIN/password or the master password (only the master password when the policy
 * says so). Wrong tries here have their own growing wait; they never disable the PIN or erase data (only the lock screen does).
 */
async function authorize(auth: SecretInput): Promise<AuthResult> {
  // A byte secret is NFKC-normalised for the KDF (ASCII returns the same array) and every byte copy is wiped afterwards.
  const norm = typeof auth === 'string' ? auth : nfkcBytes(auth)
  try {
    return await authorizeWith(norm)
  } finally {
    if (norm !== auth) wipeSecret(norm)
    wipeSecret(auth)
  }
}

async function authorizeWith(auth: SecretInput): Promise<AuthResult> {
  if (!hasLock()) return { ok: true }
  if (!keyLive() || decoy) return { ok: false }
  const t = now()
  if (t < authBlockedUntil) return { ok: false, retryIn: Math.ceil((authBlockedUntil - t) / 1000) }
  const tryWrap = async (m: UnlockMethod): Promise<boolean> => {
    const w = vault.wraps[m]
    const key = w ? await unwrapLive(auth, w, m) : null
    const ok = !!key && keyLive() && sameAsLive(key)
    discard(key)
    return ok
  }
  let method: UnlockMethod | null = null
  if (vault.policy.requireMasterForSettings && vault.wraps.master) method = (await tryWrap('master')) ? 'master' : null
  else if (await tryWrap('primary')) method = 'primary'
  else if (await tryWrap('master')) method = 'master'
  if (method) {
    authFailures = 0
    authBlockedUntil = 0
    if (isLegacyWrap(vault.wraps[method]!)) await upgradeWrap(method, auth)
    return { ok: true }
  }
  authFailures++
  logEvent('settings-unlock-failed')
  const wait = retryDelayMs(authFailures, AUTH_FREE_ATTEMPTS)
  authBlockedUntil = wait ? t + wait : 0
  return wait ? { ok: false, retryIn: Math.ceil(wait / 1000) } : { ok: false }
}

const denied = (a?: { retryIn?: number }): SecurityResult => ({
  ok: false,
  error: a?.retryIn
    ? `Too many wrong tries. Wait ${a.retryIn} seconds before trying again.`
    : vault.policy.requireMasterForSettings && vault.wraps.master
      ? 'Enter your master password to change security settings.'
      : 'Enter your current PIN/password (or master password) to confirm.'
})

/** Checks the current secret for a section lock or a Security page unlock; counted and logged like any other try. */
export function verifyAuth(auth: SecretInput): Promise<boolean> {
  return serial(async () => {
    if (locked) return false
    const a = await authorize(auth)
    return a.ok
  })
}

/** Like verifyAuth, for the Security page (logged as a Security-page unlock). */
export function unlockSettings(auth: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    const a = await authorize(auth)
    if (a.ok) logEvent('settings-unlock')
    return a.ok ? { ok: true } : denied(a)
  })
}

// --- credentials -------------------------------------------------------------------------------------------------

/** After a real credential changes, a decoy credential that now equals it is removed (it must never open real data). */
async function dropCollidingDecoys(primarySecret: SecretInput | null, masterSecret: SecretInput | null): Promise<boolean> {
  let dropped = false
  for (const [k, purpose] of [['primary', 'decoy-primary'], ['password', 'decoy-password']] as const) {
    const v = vault.decoy[k]
    if (!v) continue
    for (const s of [primarySecret, masterSecret]) {
      if (s && s.length > 0 && (await checkVerifier(s, purpose, v))) {
        delete vault.decoy[k]
        if (k === 'primary') delete vault.decoyPinLength
        dropped = true
      }
    }
  }
  return dropped
}

/**
 * Runs `fn` with the NFKC form of a NEW credential (a PIN/password being set) and wipes every byte copy afterwards,
 * the caller's array included, whatever happens. Text passes through (the KDF normalises it).
 */
async function withNewSecret<T>(secret: SecretInput | null, fn: (s: SecretInput | null) => Promise<T>): Promise<T> {
  const norm = secret === null || typeof secret === 'string' ? secret : nfkcBytes(secret)
  try {
    return await fn(norm)
  } finally {
    if (norm !== secret) wipeSecret(norm)
    wipeSecret(secret)
  }
}

/** Text for the strength rules only (length and common-password list); a transient copy that cannot be wiped (docs/SECURITY.md). */
const policyText = (s: SecretInput): string => (typeof s === 'string' ? s : new TextDecoder().decode(s))

export function setPrimary(auth: SecretInput, mode: LockMode, secret: SecretInput): Promise<SecurityResult> {
  return withNewSecret(secret, (s) => setPrimaryWith(auth, mode, s as SecretInput))
}

function setPrimaryWith(auth: SecretInput, mode: LockMode, secret: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (locked) return { ok: false, error: 'Unlock the app first.' }
    if (mode !== 'off') {
      const refusal = sealerRefusal()
      if (refusal) return { ok: false, error: refusal }
    }
    const resetting = needsNewSecret
    if (!resetting) {
      const a = await authorize(auth)
      if (!a.ok) return denied(a)
    }
    if (mode === 'pin') {
      const p = pinProblem(policyText(secret))
      if (p) return { ok: false, error: p }
    }
    if (mode === 'password') {
      const p = passwordProblem(policyText(secret))
      if (p) return { ok: false, error: p }
    }

    if (mode === 'off') {
      if (resetting) return { ok: false, error: 'Choose a new PIN or password.' }
      await hooks?.beforeLockRemoved?.().catch(() => {})
      const live = liveKey()
      if (vault.encrypted && live) await withKeyCopy(live, (k) => hooks?.decryptAll(k))
      vault = emptyVault(vault.options)
      forgetKey()
      log = []
      await Promise.all([removeFile(logFile()), removeFile(pendingFile()), removeFile(preFile())]).catch(() => {})
    } else {
      const first = vault.mode === 'off'
      if (!keyLive()) {
        // Vault backend: the new data key is born inside the vault and never exists in this process.
        if (cryptoBackend.name === 'vault') dataHandle = cryptoBackend.generateLease(APP_KEY_DOMAIN)
        else dataKey = generateDataKey()
      }
      vault.mode = mode
      installPrimary(await wrapLive(secret, mode === 'pin', 'primary'))
      if (mode === 'pin') vault.pinLength = secret.length
      else delete vault.pinLength
      vault.lockedOut = false
      vault.failures = 0
      vault.blockedUntil = 0
      // A new lock starts with the limit on; it only disables the PIN when a way back exists.
      if (first) vault.policy = { ...vault.policy, maxAttempts: LIMIT_DEFAULT, action: 'master' }
      if (await dropCollidingDecoys(secret, null)) logEvent('credential-changed', undefined, 'decoy-removed')
      logEvent('credential-changed', mode === 'pin' ? 'pin' : 'password')
    }
    needsNewSecret = false
    await persist()
    emit()
    return { ok: true }
  })
}

export function setMaster(auth: SecretInput, value: SecretInput | null): Promise<SecurityResult> {
  return withNewSecret(value, (v) => setMasterWith(auth, v))
}

function setMasterWith(auth: SecretInput, value: SecretInput | null): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    if (value === null) {
      if (vault.policy.action === 'master' && !vault.wraps.recovery && vault.lockedOut) {
        return { ok: false, error: 'The PIN is switched off. Unlock with the master password first, then remove it.' }
      }
      delete vault.wraps.master
    } else {
      const p = passwordProblem(policyText(value), MASTER_MIN)
      if (p) return { ok: false, error: p }
      vault.wraps.master = await wrapLive(value, false, 'master')
      if (await dropCollidingDecoys(null, value)) logEvent('credential-changed', undefined, 'decoy-removed')
    }
    logEvent('credential-changed', 'master')
    await persist()
    emit()
    return { ok: true }
  })
}

export function newRecoveryKey(auth: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    const key = generateRecoveryKey()
    vault.wraps.recovery = await wrapLive(key, false, 'recovery')
    logEvent('credential-changed', 'recovery')
    await persist()
    emit()
    return { ok: true, key }
  })
}

export function removeRecoveryKey(auth: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.policy.action === 'master' && !vault.wraps.master) {
      return { ok: false, error: 'The retry limit needs a master password or recovery key. Change it first.' }
    }
    delete vault.wraps.recovery
    logEvent('credential-changed', 'recovery')
    await persist()
    emit()
    return { ok: true }
  })
}

export function setQuestions(auth: SecretInput, prompts: string[] | null, answers: string[]): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    if (prompts === null) {
      delete vault.wraps.questions
      vault.questions = []
    } else {
      const cleaned = prompts.map((p) => p.trim())
      if (cleaned.length !== 3 || cleaned.some((p) => !p)) return { ok: false, error: 'Choose 3 questions.' }
      if (new Set(cleaned).size !== 3) return { ok: false, error: 'Pick 3 different questions.' }
      if (answers.length !== 3 || answers.some((x) => x.trim().length < 2)) {
        return { ok: false, error: 'Each answer needs at least 2 characters.' }
      }
      vault.questions = cleaned
      vault.wraps.questions = await wrapLive(normalizeAnswers(answers), true, 'questions')
    }
    logEvent('credential-changed', 'questions')
    await persist()
    emit()
    return { ok: true }
  })
}

export function setOptions(opts: SecurityOptions): Promise<void> {
  return serial(async () => {
    if (isLocked()) return
    vault.options = {
      lockOnMinimize: !!opts.lockOnMinimize,
      idleMinutes: Math.max(0, Number(opts.idleMinutes) || 0),
      autoUnlockPin: opts.autoUnlockPin !== false,
      shuffleKeypad: !!opts.shuffleKeypad,
      protectedClipboardClearSeconds:
        typeof opts.protectedClipboardClearSeconds === 'number' && Number.isFinite(opts.protectedClipboardClearSeconds)
          ? Math.max(0, Math.min(1800, Math.round(opts.protectedClipboardClearSeconds)))
          : 60,
      blockProtectedCopy: !!opts.blockProtectedCopy,
      hideFromCapture: opts.hideFromCapture !== false,
      hideProtectedFromCapture: !!opts.hideProtectedFromCapture
    }
    await persist()
    emit()
  })
}

export function setPolicy(auth: SecretInput, policy: RetryPolicy, confirm: string): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    const next: RetryPolicy = {
      maxAttempts: Math.min(LIMIT_MAX, Math.max(0, Math.floor(Number(policy.maxAttempts) || 0))),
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
    logEvent('policy-changed', undefined, 'retry')
    await persist()
    emit()
    return { ok: true }
  })
}

export interface AccessSettings {
  passwordAfter: PasswordAfter
  projectClose: ProjectClose
  sections: Record<SectionName, boolean>
}

/** Password-after-lock, project auto-close and section locks (needs authentication). */
export function setAccess(auth: SecretInput, next: AccessSettings): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    vault.access.passwordAfter = normalizePasswordAfter(next.passwordAfter)
    vault.projectClose = normalizeProjectClose(next.projectClose)
    vault.sections = { library: !!next.sections?.library, jobs: !!next.sections?.jobs }
    for (const s of ['library', 'jobs'] as const) if (!vault.sections[s]) sectionOpen.delete(s)
    logEvent('policy-changed', undefined, 'access')
    await persist()
    emit()
    return { ok: true }
  })
}

/** Optional decoy credentials: stored as check values only; they open nothing and are refused if they equal a real credential. */
export function setDecoy(auth: SecretInput, which: 'primary' | 'password', secret: SecretInput | null): Promise<SecurityResult> {
  return withNewSecret(secret, (s) => setDecoyWith(auth, which, s))
}

function setDecoyWith(auth: SecretInput, which: 'primary' | 'password', secret: SecretInput | null): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    if (secret === null) {
      delete vault.decoy[which]
      if (which === 'primary') delete vault.decoyPinLength
    } else {
      if (which === 'password' && vault.mode !== 'pin') return { ok: false, error: 'A separate decoy password is for PIN setups. Use the decoy PIN field instead.' }
      const problem = which === 'primary' && vault.mode === 'pin' ? pinProblem(policyText(secret)) : passwordProblem(policyText(secret), which === 'password' ? MASTER_MIN : undefined)
      if (problem) return { ok: false, error: problem }
      for (const m of ['primary', 'master'] as const) {
        const w = vault.wraps[m]
        const k = w ? await unwrapLive(secret, w, m) : null
        if (k) {
          discard(k)
          return { ok: false, error: 'A decoy must be different from your real PIN and passwords.' }
        }
      }
      const other = vault.decoy[which === 'primary' ? 'password' : 'primary']
      if (other && (await checkVerifier(secret, which === 'primary' ? 'decoy-password' : 'decoy-primary', other))) {
        return { ok: false, error: 'The two decoy credentials must differ.' }
      }
      vault.decoy[which] = await makeVerifier(secret, which === 'primary' ? 'decoy-primary' : 'decoy-password')
      if (which === 'primary') {
        if (vault.mode === 'pin') vault.decoyPinLength = secret.length
        else delete vault.decoyPinLength
      }
    }
    logEvent('policy-changed', undefined, 'decoy')
    await persist()
    emit()
    return { ok: true }
  })
}

// --- section locks -----------------------------------------------------------------------------------------------

export const sectionLocked = (name: SectionName): boolean => hasLock() && !decoy && vault.sections[name] && !sectionOpen.has(name)

/** Opens a locked section after a PIN/password check (counted, logged). */
export function openSection(name: SectionName, auth: SecretInput): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (!vault.sections[name]) return { ok: true }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    sectionOpen.add(name)
    logEvent('section-unlocked', undefined, name)
    emit()
    return { ok: true }
  })
}

export function closeSection(name: SectionName): void {
  sectionOpen.delete(name)
  emit()
}

// --- encryption, wipe --------------------------------------------------------------------------------------------

export function setEncrypted(auth: SecretInput, on: boolean): Promise<SecurityResult> {
  return serial(async () => {
    if (isLocked()) return { ok: false, error: 'Unlock the app first.' }
    if (vault.mode === 'off') return { ok: false, error: 'Set a PIN or password first.' }
    const a = await authorize(auth)
    if (!a.ok) return denied(a)
    if (!keyLive()) return { ok: false, error: 'Unlock the app first.' }
    if (on === vault.encrypted) return { ok: true }
    await withKeyCopy(liveKey()!, (k) => (on ? hooks?.encryptAll(k) : hooks?.decryptAll(k)))
    vault.encrypted = on
    logEvent('policy-changed', undefined, 'encryption')
    await persist()
    emit()
    return { ok: true }
  })
}

/** Used by the wipe: removes every way to recover the data key. */
export async function destroyVault(): Promise<void> {
  forgetKey()
  vault = emptyVault()
  legacy = null
  damaged = false
  decoy = false
  log = []
  await rm(backupPath(vaultFile()), { force: true })
  await rm(vaultFile(), { force: true })
  await rm(legacyFile(), { force: true })
  await rm(preFile(), { force: true })
  await rm(logFile(), { force: true })
  await rm(pendingFile(), { force: true })
}

/** True when a PIN/password lock exists (what the Browser lock and other section locks are built on). */
export const lockConfigured = (): boolean => hasLock()

/** Test aids: the raw vault object, waiting for queued writes, and a clean slate (a "restart" is reset + initSecurity). */
export const __vaultForTests = (): VaultFile => vault
export const __settled = (): Promise<unknown> => chain
export function __resetForTests(): void {
  if (idleTimer) clearInterval(idleTimer)
  forgetKey()
  vault = emptyVault()
  legacy = null
  hooks = null
  locked = false
  needsNewSecret = false
  decoy = false
  authFailures = 0
  authBlockedUntil = 0
  closeNow = false
  sessionAlert = null
  sectionOpen.clear()
  log = []
  damaged = false
}
