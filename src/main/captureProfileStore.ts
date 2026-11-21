/**
 * Per-user-profile capture profile store (`captureprofiles.json`, or `captureprofiles.enc` while encryption is on).
 * Same pattern as trackPresetStore / fxPresets: no Electron import; the caller passes the profile folder and the data key.
 * Protected profiles: sealed with the data key before disk; plaintext copy removed. Locked: refuse read/write.
 * A damaged store is renamed aside (kept), never overwritten. Never stores OS capture grants (shared parser strips them).
 */

import { existsSync } from 'node:fs'
import { lstat, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import {
  CAPTURE_PROFILE_CAPS,
  emptyCaptureProfileStore,
  listCaptureProfiles,
  parseCaptureProfileStore,
  removeCaptureProfile,
  setActiveCaptureProfile,
  upsertCaptureProfile,
  type CaptureProfileInput,
  type CaptureProfileStore
} from '../shared/captureProfiles'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const CAPTURE_PROFILES_NAME = 'captureprofiles'
export const MAX_CAPTURE_PROFILE_STORE = CAPTURE_PROFILE_CAPS.storeBytes + 64 * 1024

export type CaptureProfileLoad = { store: CaptureProfileStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const files = (dir: string): { enc: string; plain: string } => ({
  enc: path.join(dir, `${CAPTURE_PROFILES_NAME}.enc`),
  plain: path.join(dir, `${CAPTURE_PROFILES_NAME}.json`)
})

const insideDir = (file: string, dir: string): boolean =>
  path.dirname(path.resolve(file)).toLowerCase() === path.resolve(dir).toLowerCase()

async function regularSize(file: string, dir: string): Promise<number> {
  if (!insideDir(file, dir)) throw new Error('capture profile path is outside the profile folder')
  const st = await lstat(file)
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('capture profile file is not a regular file')
  if (st.size > MAX_CAPTURE_PROFILE_STORE) throw new Error('capture profile file too large')
  return st.size
}

async function readRaw(file: string, dir: string, crypto: CacheCrypto, encrypted: boolean): Promise<unknown> {
  await regularSize(file, dir)
  if (encrypted) {
    const key = crypto.key()
    if (!key) throw new Error('locked')
    return JSON.parse(decryptBuffer(key, await readFile(file)).toString('utf8'))
  }
  return JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''))
}

const readStore = async (file: string, dir: string, key: BufferKey, sealed: boolean): Promise<CaptureProfileStore | null> => {
  try {
    return parseCaptureProfileStore(await readRaw(file, dir, { encrypted: () => sealed, key: () => key }, sealed))
  } catch {
    return null
  }
}

/** Turns store encryption on/off. Copy over delete; unreadable plaintext is sealed aside when encrypting. */
export async function convertCaptureProfiles(dir: string, key: BufferKey, toEncrypted: boolean, now = Date.now()): Promise<void> {
  const { enc, plain } = files(dir)
  const src = toEncrypted ? plain : enc
  const dst = toEncrypted ? enc : plain
  if (!existsSync(src)) return
  const source = await readStore(src, dir, key, !toEncrypted)
  if (!source) {
    if (toEncrypted && existsSync(plain)) {
      try {
        await writeAtomic(path.join(dir, `${CAPTURE_PROFILES_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
        await rm(plain, { force: true })
      } catch {
        /* leave source if seal fails */
      }
    }
    return
  }
  const target = existsSync(dst) ? await readStore(dst, dir, key, toEncrypted) : null
  if (existsSync(dst) && !target) return
  const ids = new Set((target?.profiles ?? []).map((p) => p.id))
  const merged = target
    ? parseCaptureProfileStore({
        ...target,
        profiles: [...target.profiles, ...source.profiles.filter((p) => !ids.has(p.id))]
      })
    : source
  if (!merged) {
    if (toEncrypted) {
      await writeAtomic(path.join(dir, `${CAPTURE_PROFILES_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
      await rm(plain, { force: true })
    }
    return
  }
  const text = JSON.stringify(merged)
  await writeAtomic(dst, toEncrypted ? encryptBuffer(key, Buffer.from(text, 'utf8')) : text)
  await rm(src, { force: true })
}

/** Reads THIS user profile's capture profiles. Locked: empty + locked. Damaged: empty + damaged; file kept. */
export async function loadCaptureProfiles(dir: string, crypto: CacheCrypto): Promise<CaptureProfileLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyCaptureProfileStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  const key = crypto.key()
  if (!existsSync(file) && existsSync(encrypted ? plain : enc) && key) {
    await convertCaptureProfiles(dir, key, encrypted).catch(() => undefined)
  }
  if (!existsSync(file)) return { store: emptyCaptureProfileStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  try {
    const store = parseCaptureProfileStore(await readRaw(file, dir, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyCaptureProfileStore(), state: 'damaged' }
  } catch {
    return { store: emptyCaptureProfileStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Protected: sealed; plaintext removed. Locked: refused. Unreadable current file renamed aside first
 * (plaintext sealed before move when encryption is on).
 */
export async function saveCaptureProfiles(dir: string, crypto: CacheCrypto, store: CaptureProfileStore, now = Date.now()): Promise<void> {
  if (parseCaptureProfileStore(store) === null) throw new Error('The capture profiles are not valid and were not saved.')
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) throw new Error('Montage Mirage is locked.')
  for (const [file, isEnc] of [
    [enc, true],
    [plain, false]
  ] as const) {
    if (!existsSync(file)) continue
    let readable = false
    let regular = true
    try {
      await regularSize(file, dir)
    } catch {
      regular = false
    }
    try {
      if (regular && isEnc === encrypted) readable = parseCaptureProfileStore(await readRaw(file, dir, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    const aside = path.join(dir, `${CAPTURE_PROFILES_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
    if (!isEnc && encrypted && regular) {
      await writeAtomic(aside, encryptBuffer(key!, await readFile(file)))
      await rm(file, { force: true })
    } else await rename(file, aside)
  }
  const text = JSON.stringify(store)
  if (encrypted) {
    await writeAtomic(enc, encryptBuffer(key!, Buffer.from(text, 'utf8')))
    await rm(plain, { force: true })
  } else {
    await writeAtomic(plain, text)
    await rm(enc, { force: true })
  }
}

// ---- IPC ------------------------------------------------------------------------------------------------------------------

export const CAPTURE_PROFILE_CHANNELS = [
  'captureProfiles:list',
  'captureProfiles:save',
  'captureProfiles:delete',
  'captureProfiles:setActive'
] as const

export interface CaptureProfileIpcDeps {
  decoy(): boolean
  dir(): string
  crypto: CacheCrypto
}

export type CaptureProfileReply = { ok: true; [k: string]: unknown } | { ok: false; reason: string }

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const LOCKED: CaptureProfileReply = { ok: false, reason: 'Montage Mirage is locked.' }

/**
 * captureProfiles:* handlers. List includes builtins + customs. Save/delete never start a recording.
 * Decoy: nothing read or written. Locked: refused.
 */
export function registerCaptureProfileIpc(handle: Handle, deps: CaptureProfileIpcDeps): void {
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn)
    queue = run.catch(() => undefined)
    return run
  }
  const guard = (fn: (e: unknown, ...a: unknown[]) => Promise<CaptureProfileReply>) => async (e: unknown, ...a: unknown[]): Promise<CaptureProfileReply> => {
    try {
      return await fn(e, ...a)
    } catch (err) {
      return { ok: false, reason: (err as Error).message || 'The capture profiles could not be changed.' }
    }
  }

  handle(
    'captureProfiles:list',
    guard(async () => {
      if (deps.decoy()) return { ok: true, state: 'new', profiles: listCaptureProfiles(emptyCaptureProfileStore()), activeId: null }
      const l = await loadCaptureProfiles(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      return { ok: true, state: l.state, profiles: listCaptureProfiles(l.store), activeId: l.store.activeId }
    })
  )

  handle(
    'captureProfiles:save',
    guard(async (_e, input) =>
      serial(async () => {
        if (deps.decoy()) return { ok: true }
        const l = await loadCaptureProfiles(deps.dir(), deps.crypto)
        if (l.state === 'locked') return LOCKED
        const r = upsertCaptureProfile(l.store, input as CaptureProfileInput)
        if (!r.ok) return { ok: false, reason: r.error }
        await saveCaptureProfiles(deps.dir(), deps.crypto, r.store)
        return { ok: true, activeId: r.store.activeId, profiles: listCaptureProfiles(r.store) }
      })
    )
  )

  handle(
    'captureProfiles:delete',
    guard(async (_e, id) =>
      serial(async () => {
        if (typeof id !== 'string' || id.length < 1 || id.length > 40) return { ok: false, reason: 'That profile is not there.' }
        if (deps.decoy()) return { ok: true }
        const l = await loadCaptureProfiles(deps.dir(), deps.crypto)
        if (l.state === 'locked') return LOCKED
        const next = removeCaptureProfile(l.store, id)
        await saveCaptureProfiles(deps.dir(), deps.crypto, next)
        return { ok: true, activeId: next.activeId, profiles: listCaptureProfiles(next) }
      })
    )
  )

  handle(
    'captureProfiles:setActive',
    guard(async (_e, id) =>
      serial(async () => {
        if (id !== null && (typeof id !== 'string' || id.length < 1 || id.length > 40)) {
          return { ok: false, reason: 'That profile is not there.' }
        }
        if (deps.decoy()) return { ok: true, activeId: typeof id === 'string' ? id : null, startsCapture: false }
        const l = await loadCaptureProfiles(deps.dir(), deps.crypto)
        if (l.state === 'locked') return LOCKED
        const next = setActiveCaptureProfile(l.store, typeof id === 'string' ? id : null)
        await saveCaptureProfiles(deps.dir(), deps.crypto, next)
        // startsCapture is always false: selecting/applying a profile never records.
        return { ok: true, activeId: next.activeId, startsCapture: false, profiles: listCaptureProfiles(next) }
      })
    )
  )
}
