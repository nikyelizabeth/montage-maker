// Per-profile track and strip presets (`trackpresets.json`, or `trackpresets.enc` while the profile's encryption is on). Same
// pattern as insertPresets.ts / pluginPresets.ts: no Electron import, the caller passes the profile folder and the data key.
// Plugin state inside a preset is as sensitive as project data: with encryption on, the store is sealed and any plaintext copy
// is removed; no temp file is ever written in the clear (writeAtomic sits next to the target and is written already sealed).
// Nothing in a request names a path: the two store files are fixed names inside the profile folder, and a file that is a
// symlink or not a regular file is refused. A damaged store is renamed aside (kept), never overwritten.

import { existsSync } from 'node:fs'
import { lstat, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { TRACK_PRESET_CAPS, addTrackPreset, emptyTrackPresetStore, parseTrackPresetStore, presetHasPluginState, removeTrackPreset, trackPresetProblem, type TrackPreset, type TrackPresetStore } from '../shared/music/trackPresets'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const TRACK_PRESETS_NAME = 'trackpresets'
/** Size cap before reading: plugin state (64 MB decoded, base64 = 4/3) + JSON overhead + encryption overhead. */
export const MAX_TRACK_PRESET_STORE = Math.ceil((TRACK_PRESET_CAPS.totalBytes * 4) / 3) + TRACK_PRESET_CAPS.presets * 8192 + 64 * 1024

export type TrackPresetLoad = { store: TrackPresetStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const files = (dir: string): { enc: string; plain: string } => ({ enc: path.join(dir, `${TRACK_PRESETS_NAME}.enc`), plain: path.join(dir, `${TRACK_PRESETS_NAME}.json`) })

/** True when `file` resolves directly inside `dir` (the names are fixed; this guards the folder argument itself). */
const insideDir = (file: string, dir: string): boolean => path.dirname(path.resolve(file)).toLowerCase() === path.resolve(dir).toLowerCase()

/** Size of a regular file, or throws: a symlink, a directory or an oversized file is refused before any byte is read. */
async function regularSize(file: string, dir: string): Promise<number> {
  if (!insideDir(file, dir)) throw new Error('preset path is outside the profile folder')
  const st = await lstat(file)
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('preset file is not a regular file')
  if (st.size > MAX_TRACK_PRESET_STORE) throw new Error('preset file too large')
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

const readStore = async (file: string, dir: string, key: BufferKey, sealed: boolean): Promise<TrackPresetStore | null> => {
  try {
    return parseTrackPresetStore(await readRaw(file, dir, { encrypted: () => sealed, key: () => key }, sealed))
  } catch {
    return null
  }
}

/**
 * Turns this store's encryption on or off (storage.ts encryptAll/decryptAll, and `loadTrackPresets` for a store left in the
 * other format by older builds). Copy over delete: the new file is written before the old one is removed; a source that
 * cannot be read as a valid store is left where it is (no preset is ever deleted). A target that already exists is merged
 * (its presets win on equal ids); if the merge breaks the caps, a plaintext source is sealed aside as
 * `trackpresets.damaged-<time>.json.enc` instead (never left in the clear while encryption is on).
 */
export async function convertTrackPresets(dir: string, key: BufferKey, toEncrypted: boolean, now = Date.now()): Promise<void> {
  const { enc, plain } = files(dir)
  const src = toEncrypted ? plain : enc
  const dst = toEncrypted ? enc : plain
  if (!existsSync(src)) return
  const source = await readStore(src, dir, key, !toEncrypted)
  if (!source) {
    // Damaged plaintext while turning encryption on: seal aside (same as the merge-failure branch),
    // never leave the broken file in the clear (REVIEW-1.6.13 L4).
    if (toEncrypted && existsSync(plain)) {
      try {
        await writeAtomic(path.join(dir, `${TRACK_PRESETS_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
        await rm(plain, { force: true })
      } catch {
        // Leave the source where it is if seal fails — never delete plaintext without a sealed copy.
      }
    }
    return
  }
  const target = existsSync(dst) ? await readStore(dst, dir, key, toEncrypted) : null
  if (existsSync(dst) && !target) return
  const ids = new Set((target?.presets ?? []).map((p) => p.id))
  const merged = target ? parseTrackPresetStore({ ...target, presets: [...target.presets, ...source.presets.filter((p) => !ids.has(p.id))] }) : source
  if (!merged) {
    if (toEncrypted) {
      await writeAtomic(path.join(dir, `${TRACK_PRESETS_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
      await rm(plain, { force: true })
    }
    return
  }
  const text = JSON.stringify(merged)
  await writeAtomic(dst, toEncrypted ? encryptBuffer(key, Buffer.from(text, 'utf8')) : text)
  await rm(src, { force: true })
}

/** Reads THIS profile's presets. Locked: nothing read. Damaged: empty + 'damaged'; the file stays. */
export async function loadTrackPresets(dir: string, crypto: CacheCrypto): Promise<TrackPresetLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyTrackPresetStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  // A store only in the other format (encryption toggled by a build that did not convert it): convert it, then read.
  const key = crypto.key()
  if (!existsSync(file) && existsSync(encrypted ? plain : enc) && key) await convertTrackPresets(dir, key, encrypted).catch(() => undefined)
  if (!existsSync(file)) return { store: emptyTrackPresetStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  try {
    const store = parseTrackPresetStore(await readRaw(file, dir, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyTrackPresetStore(), state: 'damaged' }
  } catch {
    return { store: emptyTrackPresetStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Protected profile: sealed with the data key and any plaintext copy removed. Locked: refused. A current file
 * that cannot be read as a valid store is renamed to `trackpresets.damaged-<time>.<ext>` first (a plaintext one is sealed
 * before it is moved while encryption is on, then removed).
 */
export async function saveTrackPresets(dir: string, crypto: CacheCrypto, store: TrackPresetStore, now = Date.now()): Promise<void> {
  if (parseTrackPresetStore(store) === null) throw new Error('The presets are not valid and were not saved.')
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) throw new Error('Montage Mirage is locked.')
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
      if (regular && isEnc === encrypted) readable = parseTrackPresetStore(await readRaw(file, dir, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    const aside = path.join(dir, `${TRACK_PRESETS_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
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

export const TRACK_PRESET_CHANNELS = ['trackPresets:list', 'trackPresets:save', 'trackPresets:delete'] as const

/** What the handlers need from main; injected so this module stays Electron-free. `dir` = the active profile folder. */
export interface TrackPresetIpcDeps {
  enabled(): boolean
  decoy(): boolean
  dir(): string
  crypto: CacheCrypto
  /** Main's own protection signal (unlocked keyring or editor project not known-unprotected). OR'd with the renderer flag. */
  mainProtected?(): boolean
}

export type TrackPresetReply = { ok: true; [k: string]: unknown } | { ok: false; reason: string; exists?: true }
type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const LOCKED: TrackPresetReply = { ok: false, reason: 'Montage Mirage is locked.' }
const PROTECTED_REASON = 'This project is protected. Turn on encryption for your profile to save its plugin settings as a preset.'

/**
 * trackPresets:* handlers. Every reply is `{ ok, reason }`; nothing throws to the renderer. Mutations run one at a time.
 * `save` never replaces a same-name preset unless the caller says `overwrite` (the window asks the user first). Decoy session:
 * nothing read or written. Locked: refused.
 */
export function registerTrackPresetIpc(handle: Handle, deps: TrackPresetIpcDeps): void {
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn)
    queue = run.catch(() => undefined)
    return run
  }
  const guard = (fn: (e: unknown, ...a: unknown[]) => Promise<TrackPresetReply>) => async (e: unknown, ...a: unknown[]): Promise<TrackPresetReply> => {
    if (!deps.enabled()) return { ok: false, reason: 'Music Studio is not enabled in this build.' }
    try {
      return await fn(e, ...a)
    } catch (err) {
      return { ok: false, reason: (err as Error).message || 'The presets could not be changed.' }
    }
  }
  const mutate = (change: (s: TrackPresetStore) => ReturnType<typeof addTrackPreset>): Promise<TrackPresetReply> =>
    serial(async () => {
      if (deps.decoy()) {
        const r = change(emptyTrackPresetStore())
        return r.ok ? { ok: true } : { ok: false, reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
      }
      const l = await loadTrackPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const r = change(l.store)
      if (!r.ok) return { ok: false, reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
      await saveTrackPresets(deps.dir(), deps.crypto, r.store)
      return { ok: true }
    })

  handle('trackPresets:list', guard(async () => {
    if (deps.decoy()) return { ok: true, state: 'new', presets: [] }
    const l = await loadTrackPresets(deps.dir(), deps.crypto)
    return { ok: true, state: l.state, presets: l.store.presets }
  }))
  // save(preset, overwrite, protectedProject): the shared rules re-validate the preset; plugin state from a protected project
  // is refused while the profile itself is not encrypted (no plaintext copy of protected content on disk).
  // Protection = renderer flag OR main's own signal (never trust the renderer alone — REVIEW-1.6.13 M2).
  handle('trackPresets:save', guard(async (_e, preset, overwrite, protectedProject) => {
    const problem = trackPresetProblem(preset)
    if (problem) return { ok: false, reason: 'These settings cannot be saved as a preset.' }
    const p = preset as TrackPreset
    const isProtected = protectedProject !== false || deps.mainProtected?.() === true
    if (presetHasPluginState(p) && !deps.crypto.encrypted() && isProtected) return { ok: false, reason: PROTECTED_REASON }
    return mutate((s) => addTrackPreset(s, p, overwrite === true))
  }))
  handle('trackPresets:delete', guard(async (_e, id) => {
    if (typeof id !== 'string' || id.length < 1 || id.length > 128) return { ok: false, reason: 'That preset is not there.' }
    return mutate((s) => removeTrackPreset(s, id))
  }))
}
