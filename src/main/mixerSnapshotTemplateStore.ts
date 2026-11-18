// Per-profile mix templates (MX-8: `mixtemplates.json`, or `mixtemplates.enc` while the profile's encryption is on). Same
// pattern as trackPresetStore.ts: no Electron import, the caller passes the profile folder and the data key. With encryption on
// the store is sealed and any plaintext copy removed; no temp file is ever written in the clear. A template taken from a
// protected project is refused while the profile itself is not encrypted (no plaintext copy of protected content on disk).
// Nothing in a request names a path; a store file that is a symlink or not a regular file is refused; a damaged store is
// renamed aside (kept), never overwritten.

import { existsSync } from 'node:fs'
import { lstat, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { MIX_TEMPLATE_CAPS, addMixTemplate, emptyMixTemplateStore, mixTemplateProblem, parseMixTemplateStore, removeMixTemplate, type MixTemplate, type MixTemplateEdit, type MixTemplateStore } from '../shared/music/mixerSnapshotTemplates'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const MIX_TEMPLATES_NAME = 'mixtemplates'
/** Size cap before reading: the store's own cap (UTF-16 units, so at most 3 bytes each in UTF-8) + encryption overhead. */
export const MAX_MIX_TEMPLATE_STORE = MIX_TEMPLATE_CAPS.chars * 3 + 64 * 1024

export type MixTemplateLoad = { store: MixTemplateStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const files = (dir: string): { enc: string; plain: string } => ({ enc: path.join(dir, `${MIX_TEMPLATES_NAME}.enc`), plain: path.join(dir, `${MIX_TEMPLATES_NAME}.json`) })
const insideDir = (file: string, dir: string): boolean => path.dirname(path.resolve(file)).toLowerCase() === path.resolve(dir).toLowerCase()

async function regularSize(file: string, dir: string): Promise<number> {
  if (!insideDir(file, dir)) throw new Error('template path is outside the profile folder')
  const st = await lstat(file)
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('template file is not a regular file')
  if (st.size > MAX_MIX_TEMPLATE_STORE) throw new Error('template file too large')
  return st.size
}

async function readRaw(file: string, dir: string, crypto: CacheCrypto, encrypted: boolean): Promise<unknown> {
  await regularSize(file, dir)
  if (encrypted) {
    const key = crypto.key()
    if (!key) throw new Error('locked')
    return JSON.parse(decryptBuffer(key, await readFile(file)).toString('utf8'))
  }
  return JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, ''))
}

/** Protected templates set aside (sealed) while the profile's encryption is off; merged back when it is turned on again. */
export const MIX_TEMPLATES_KEPT = `${MIX_TEMPLATES_NAME}.protected-kept.enc`

const readStore = async (file: string, dir: string, key: BufferKey, sealed: boolean): Promise<MixTemplateStore | null> => {
  try {
    return parseMixTemplateStore(await readRaw(file, dir, { encrypted: () => sealed, key: () => key }, sealed))
  } catch {
    return null
  }
}

/** `a`'s templates, then `b`'s whose id `a` does not have; null when the result breaks the store's caps. */
const merge = (a: MixTemplateStore, b: MixTemplateStore | null): MixTemplateStore | null => {
  if (!b) return a
  const ids = new Set(a.templates.map((t) => t.id))
  return parseMixTemplateStore({ ...a, templates: [...a.templates, ...b.templates.filter((t) => !ids.has(t.id))] })
}

/**
 * Turns this store's encryption on or off (storage.ts encryptAll/decryptAll, and `loadMixTemplates` for a store left in the
 * other format by older builds). Copy over delete: the new file is written before the old one is removed; a source that
 * cannot be read as a valid store is left where it is (no template is ever deleted). A target that already exists is merged
 * (its templates win on equal ids). Turning encryption off never writes a protected template in the clear: those stay sealed
 * in MIX_TEMPLATES_KEPT and are merged back when encryption is turned on again.
 */
export async function convertMixTemplates(dir: string, key: BufferKey, toEncrypted: boolean, now = Date.now()): Promise<void> {
  const { enc, plain } = files(dir)
  const kept = path.join(dir, MIX_TEMPLATES_KEPT)
  const src = toEncrypted ? plain : enc
  const dst = toEncrypted ? enc : plain
  const source = existsSync(src) ? await readStore(src, dir, key, !toEncrypted) : null
  if (existsSync(src) && !source) {
    // Damaged plaintext while turning encryption on: seal aside, never leave it in the clear (REVIEW-1.6.13 L4).
    if (toEncrypted && existsSync(plain)) {
      try {
        await writeAtomic(path.join(dir, `${MIX_TEMPLATES_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
        await rm(plain, { force: true })
      } catch {
        // Leave the source where it is if seal fails — never delete plaintext without a sealed copy.
      }
    }
    return
  }
  const target = existsSync(dst) ? await readStore(dst, dir, key, toEncrypted) : null
  if (existsSync(dst) && !target) return
  if (toEncrypted) {
    const keptStore = existsSync(kept) ? await readStore(kept, dir, key, true) : null
    const base = merge(target ?? emptyMixTemplateStore(), source)
    if (!base) return
    const all = merge(base, keptStore)
    if (!source && !(keptStore && all)) return
    await writeAtomic(enc, encryptBuffer(key, Buffer.from(JSON.stringify(all ?? base), 'utf8')))
    if (source) await rm(plain, { force: true })
    if (keptStore && all) await rm(kept, { force: true })
    return
  }
  if (!source) return
  const prot = source.templates.filter((t) => t.protected)
  const open = merge(target ?? emptyMixTemplateStore(), { ...source, templates: source.templates.filter((t) => !t.protected) })
  if (!open) return
  if (prot.length) {
    const keptStore = existsSync(kept) ? await readStore(kept, dir, key, true) : null
    if (existsSync(kept) && !keptStore) return
    const all = merge({ ...source, templates: prot }, keptStore)
    if (!all) return
    await writeAtomic(kept, encryptBuffer(key, Buffer.from(JSON.stringify(all), 'utf8')))
  }
  await writeAtomic(plain, JSON.stringify(open))
  await rm(enc, { force: true })
}

/** Reads THIS profile's templates. Locked: nothing read. Damaged: empty + 'damaged'; the file stays. */
export async function loadMixTemplates(dir: string, crypto: CacheCrypto): Promise<MixTemplateLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyMixTemplateStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  // A store only in the other format (encryption toggled by a build that did not convert it): convert it, then read.
  const key = crypto.key()
  if (!existsSync(file) && existsSync(encrypted ? plain : enc) && key) await convertMixTemplates(dir, key, encrypted).catch(() => undefined)
  if (!existsSync(file)) return { store: emptyMixTemplateStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  try {
    const store = parseMixTemplateStore(await readRaw(file, dir, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyMixTemplateStore(), state: 'damaged' }
  } catch {
    return { store: emptyMixTemplateStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Encrypted profile: sealed with the data key and any plaintext copy removed; locked: refused. A protected
 * template in an unencrypted profile is refused here as well (defence in depth). A current file that cannot be read as a valid
 * store is renamed aside first (a plaintext one is sealed before it is moved while encryption is on, then removed).
 */
export async function saveMixTemplates(dir: string, crypto: CacheCrypto, store: MixTemplateStore, now = Date.now()): Promise<void> {
  if (parseMixTemplateStore(store) === null) throw new Error('The templates are not valid and were not saved.')
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) throw new Error('Montage Mirage is locked.')
  if (!encrypted && store.templates.some((t) => t.protected)) throw new Error(PROTECTED_REASON)
  for (const [file, isEnc] of [[enc, true], [plain, false]] as const) {
    if (!existsSync(file)) continue
    let readable = false
    let regular = true
    try {
      await regularSize(file, dir)
    } catch {
      regular = false
    }
    try {
      if (regular && isEnc === encrypted) readable = parseMixTemplateStore(await readRaw(file, dir, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    const aside = path.join(dir, `${MIX_TEMPLATES_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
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

export const MIX_TEMPLATE_CHANNELS = ['mixTemplates:list', 'mixTemplates:save', 'mixTemplates:delete'] as const

export interface MixTemplateIpcDeps {
  enabled(): boolean
  decoy(): boolean
  /** The active profile folder. */
  dir(): string
  crypto: CacheCrypto
  /** Main's own protection signal (unlocked keyring or editor project not known-unprotected). OR'd with the renderer flag. */
  mainProtected?(): boolean
}

export type MixTemplateReply = { ok: true; [k: string]: unknown } | { ok: false; reason: string; exists?: true }
type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const LOCKED: MixTemplateReply = { ok: false, reason: 'Montage Mirage is locked.' }
export const PROTECTED_REASON = 'This project is protected. Turn on encryption for your profile to keep its mix as a template.'

/**
 * mixTemplates:* handlers. Every reply is `{ ok, reason }`; nothing throws to the renderer. Mutations run one at a time.
 * `save(template, overwrite, protectedProject)`: unless the window says the project is NOT protected, the template is stored
 * as protected. Decoy session: nothing read or written.
 */
export function registerMixTemplateIpc(handle: Handle, deps: MixTemplateIpcDeps): void {
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn)
    queue = run.catch(() => undefined)
    return run
  }
  const guard = (fn: (e: unknown, ...a: unknown[]) => Promise<MixTemplateReply>) => async (e: unknown, ...a: unknown[]): Promise<MixTemplateReply> => {
    if (!deps.enabled()) return { ok: false, reason: 'Music Studio is not enabled in this build.' }
    try {
      return await fn(e, ...a)
    } catch (err) {
      return { ok: false, reason: (err as Error).message || 'The templates could not be changed.' }
    }
  }
  const mutate = (change: (s: MixTemplateStore) => MixTemplateEdit): Promise<MixTemplateReply> =>
    serial(async () => {
      if (deps.decoy()) {
        const r = change(emptyMixTemplateStore())
        return r.ok ? { ok: true } : { ok: false, reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
      }
      const l = await loadMixTemplates(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const r = change(l.store)
      if (!r.ok) return { ok: false, reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
      await saveMixTemplates(deps.dir(), deps.crypto, r.store)
      return { ok: true }
    })

  handle('mixTemplates:list', guard(async () => {
    if (deps.decoy()) return { ok: true, state: 'new', templates: [] }
    const l = await loadMixTemplates(deps.dir(), deps.crypto)
    return { ok: true, state: l.state, templates: l.store.templates }
  }))
  // Protection = renderer flag OR main's own signal (never trust the renderer alone — REVIEW-1.6.13 M2).
  handle('mixTemplates:save', guard(async (_e, template, overwrite, protectedProject) => {
    if (mixTemplateProblem(template)) return { ok: false, reason: 'This mix cannot be saved as a template.' }
    const mainProt = deps.mainProtected?.() === true
    const t = {
      ...(template as MixTemplate),
      protected: (template as MixTemplate).protected || protectedProject !== false || mainProt
    }
    if (t.protected && !deps.crypto.encrypted()) return { ok: false, reason: PROTECTED_REASON }
    return mutate((s) => addMixTemplate(s, t, overwrite === true))
  }))
  handle('mixTemplates:delete', guard(async (_e, id) => {
    if (typeof id !== 'string' || id.length < 1 || id.length > 128) return { ok: false, reason: 'That template is not there.' }
    return mutate((s) => removeMixTemplate(s, id))
  }))
}
