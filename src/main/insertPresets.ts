// Per-profile user presets of the built-in effects (`insertpresets.json`, or `insertpresets.enc` while the profile's
// encryption is on), plus import/export of a single `montage-insert-preset` file. No Electron import: the caller passes the
// profile folder and the data key (same pattern as pluginPresets.ts). Every file is untrusted: size-capped before reading,
// validated with the shared insert rules (src/shared/audioInserts.ts), never clamped. A damaged store is never overwritten:
// it is renamed aside (kept) before a new store is written.

import { existsSync } from 'node:fs'
import { readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  FACTORY_PRESETS,
  MAX_INSERT_PARAMS,
  MAX_PRESET_FILE_BYTES,
  USER_PRESET_CAPS,
  addUserPreset,
  deleteUserPreset,
  emptyInsertPresetStore,
  renameUserPreset,
  type InsertPreset,
  type PresetStoreResult,
  parseInsertPresetStore,
  parsePresetFile,
  presetFileText,
  type InsertPresetStore,
  type PresetFileResult,
  type UserInsertPreset
} from '../shared/audioInserts'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const INSERT_PRESETS_NAME = 'insertpresets'
/** Store size cap before reading (each preset is far below 2 KB of JSON), plus encryption overhead. */
export const MAX_INSERT_PRESET_STORE = USER_PRESET_CAPS.presets * 2048 + 64 * 1024

export type InsertPresetLoad = { store: InsertPresetStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const files = (dir: string): { enc: string; plain: string } => ({ enc: path.join(dir, `${INSERT_PRESETS_NAME}.enc`), plain: path.join(dir, `${INSERT_PRESETS_NAME}.json`) })

async function readRaw(file: string, crypto: CacheCrypto, encrypted: boolean): Promise<unknown> {
  if ((await stat(file)).size > MAX_INSERT_PRESET_STORE) throw new Error('preset file too large')
  if (encrypted) {
    const key = crypto.key()
    if (!key) throw new Error('locked')
    return JSON.parse(decryptBuffer(key, await readFile(file)).toString('utf8'))
  }
  return JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, ''))
}

/** Reads THIS profile's user presets. Locked: nothing read. Damaged (unreadable, too large, invalid): empty + 'damaged'; the file stays. */
export async function loadInsertPresets(dir: string, crypto: CacheCrypto): Promise<InsertPresetLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyInsertPresetStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  if (!existsSync(file)) return { store: emptyInsertPresetStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  try {
    const store = parseInsertPresetStore(await readRaw(file, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyInsertPresetStore(), state: 'damaged' }
  } catch {
    return { store: emptyInsertPresetStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Protected profiles: sealed with the data key and any plaintext copy removed (no plaintext preset data stays
 * on disk). Locked: refused. A current file that cannot be read as a valid store is renamed to
 * `insertpresets.damaged-<time>.<ext>` first (sealed too while encryption is on).
 */
export async function saveInsertPresets(dir: string, crypto: CacheCrypto, store: InsertPresetStore, now = Date.now()): Promise<void> {
  if (parseInsertPresetStore(store) === null) throw new Error('The presets are not valid and were not saved.')
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) throw new Error('Montage Mirage is locked.')
  for (const [file, isEnc] of [[enc, true], [plain, false]] as const) {
    if (!existsSync(file)) continue
    let readable = false
    try {
      if (isEnc === encrypted) readable = parseInsertPresetStore(await readRaw(file, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    const aside = path.join(dir, `${INSERT_PRESETS_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
    if (!isEnc && encrypted && (await stat(file)).size <= MAX_INSERT_PRESET_STORE) {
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

/** Reads one `montage-insert-preset` file the user picked. The size is checked before any byte is read. */
export async function importInsertPresetFile(file: string): Promise<PresetFileResult> {
  let size: number
  try {
    size = (await stat(file)).size
  } catch {
    return { ok: false, reason: 'The preset file could not be read.' }
  }
  if (size > MAX_PRESET_FILE_BYTES) return { ok: false, reason: 'This preset file is too large (at most 64 KB).' }
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return { ok: false, reason: 'The preset file could not be read.' }
  }
  return parsePresetFile(text, size)
}

/**
 * Writes one preset as a `montage-insert-preset` file at a path the user chose. Refused while the profile is protected: preset
 * data of a protected profile never leaves the encrypted profile store as plaintext.
 */
export async function exportInsertPresetFile(file: string, crypto: CacheCrypto, preset: Pick<UserInsertPreset, 'name' | 'type' | 'mix' | 'params'>): Promise<void> {
  if (crypto.encrypted()) throw new Error(EXPORT_PROTECTED_MESSAGE)
  await writeAtomic(file, presetFileText(preset))
}

const EXPORT_PROTECTED_MESSAGE = 'Presets of a protected profile cannot be exported to an unprotected file.'

// ---- IPC ------------------------------------------------------------------------------------------------------------------

/** The insert preset channels; the preload bridge exposes exactly these. */
export const INSERT_PRESET_CHANNELS = ['insertPresets:list', 'insertPresets:save', 'insertPresets:rename', 'insertPresets:delete', 'insertPresets:import', 'insertPresets:export'] as const

/**
 * What the handlers need from the main process. Injected so this module stays Electron-free: `dir` = the active profile
 * folder, `crypto` = the same data-key view the plugin presets use, the pickers are main-process dialogs (the renderer never
 * names a path) and resolve null when cancelled.
 */
export interface InsertPresetIpcDeps {
  enabled(): boolean
  decoy(): boolean
  dir(): string
  crypto: CacheCrypto
  newId(): string
  pickImport(e: unknown): Promise<string | null>
  pickExport(e: unknown, suggestedName: string): Promise<string | null>
}

export type InsertPresetReply = { ok: true; [k: string]: unknown } | { ok: false; reason: string; canceled?: true }
type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const LOCKED: InsertPresetReply = { ok: false, reason: 'Montage Mirage is locked.' }
const CANCELED: InsertPresetReply = { ok: false, reason: '', canceled: true }

/** An insert body from the renderer (type, mix 0..1, params in their own units), shape-checked before the shared rules run. */
function bodyFrom(x: unknown): { type: InsertPreset['type']; mix: number; params: number[] } | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  if (typeof o.type !== 'string' || o.type.length > 32 || typeof o.mix !== 'number') return null
  if (!Array.isArray(o.params) || o.params.length > MAX_INSERT_PARAMS || !o.params.every((v) => typeof v === 'number')) return null
  return { type: o.type as InsertPreset['type'], mix: o.mix, params: (o.params as number[]).slice() }
}

const presetId = (v: unknown): string | null => (typeof v === 'string' && v.length >= 1 && v.length <= 128 ? v : null)

/** A file name for the export dialog from a preset name: path and reserved characters replaced. */
export const exportFileName = (name: string): string => `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || 'preset'}.json` // eslint-disable-line no-control-regex

/**
 * insertPresets:* handlers. Every reply is `{ ok, reason }`; nothing throws to the renderer. Mutations of the profile store
 * run one at a time (read, change, write). Decoy session: factory presets only, nothing read or written (a change replies ok
 * like a normal session but is not kept). Locked: refused, nothing read.
 */
export function registerInsertPresetIpc(handle: Handle, deps: InsertPresetIpcDeps): void {
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn)
    queue = run.catch(() => undefined)
    return run
  }
  const guard = (fn: (e: unknown, ...a: unknown[]) => Promise<InsertPresetReply>) => async (e: unknown, ...a: unknown[]): Promise<InsertPresetReply> => {
    if (!deps.enabled()) return { ok: false, reason: 'Music Studio is not enabled in this build.' }
    try {
      return await fn(e, ...a)
    } catch (err) {
      return { ok: false, reason: (err as Error).message || 'The presets could not be changed.' }
    }
  }
  /** Loads, applies `change`, saves. The reply carries the changed store's presets. */
  const mutate = (change: (store: InsertPresetStore) => PresetStoreResult | Promise<PresetStoreResult>, extra: (store: InsertPresetStore) => Record<string, unknown> = () => ({})) =>
    serial(async (): Promise<InsertPresetReply> => {
      if (deps.decoy()) {
        const r = await change(emptyInsertPresetStore())
        return r.ok ? { ok: true, ...extra(r.store) } : { ok: false, reason: r.reason }
      }
      const l = await loadInsertPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const r = await change(l.store)
      if (!r.ok) return { ok: false, reason: r.reason }
      await saveInsertPresets(deps.dir(), deps.crypto, r.store)
      return { ok: true, ...extra(r.store) }
    })
  const factory = (): InsertPreset[] => FACTORY_PRESETS.map((p) => ({ ...p, params: p.params.slice() }))

  handle('insertPresets:list', guard(async () => {
    if (deps.decoy()) return { ok: true, state: 'new', factory: factory(), user: [] }
    const l = await loadInsertPresets(deps.dir(), deps.crypto)
    return { ok: true, state: l.state, factory: factory(), user: l.store.presets }
  }))
  handle('insertPresets:save', guard(async (_e, name, body) => {
    const b = bodyFrom(body)
    if (!b) return { ok: false, reason: 'These effect settings cannot be saved as a preset.' }
    if (typeof name !== 'string' || name.length > 1024) return { ok: false, reason: `A preset name has 1 to ${USER_PRESET_CAPS.name} characters.` }
    const id = deps.newId()
    return mutate((s) => addUserPreset(s, id, name, b), (s) => ({ preset: s.presets.find((p) => p.id === id) }))
  }))
  handle('insertPresets:rename', guard(async (_e, idRaw, name) => {
    const id = presetId(idRaw)
    if (!id) return { ok: false, reason: 'That preset is not there.' }
    if (typeof name !== 'string' || name.length > 1024) return { ok: false, reason: `A preset name has 1 to ${USER_PRESET_CAPS.name} characters.` }
    return mutate((s) => renameUserPreset(s, id, name))
  }))
  handle('insertPresets:delete', guard(async (_e, idRaw) => {
    const id = presetId(idRaw)
    if (!id) return { ok: false, reason: 'That preset is not there.' }
    return mutate((s) => deleteUserPreset(s, id))
  }))
  handle('insertPresets:import', guard(async (e) => {
    if (!deps.decoy() && deps.crypto.encrypted() && !deps.crypto.key()) return LOCKED
    const file = await deps.pickImport(e)
    if (!file) return CANCELED
    const f = await importInsertPresetFile(file)
    if (!f.ok) return { ok: false, reason: f.reason }
    const id = deps.newId()
    return mutate((s) => addUserPreset(s, id, f.preset.name, f.preset), (s) => ({ preset: s.presets.find((p) => p.id === id) }))
  }))
  handle('insertPresets:export', guard(async (e, idRaw) => {
    const id = presetId(idRaw)
    if (!id) return { ok: false, reason: 'That preset is not there.' }
    if (deps.crypto.encrypted()) return { ok: false, reason: EXPORT_PROTECTED_MESSAGE }
    let preset: Pick<UserInsertPreset, 'name' | 'type' | 'mix' | 'params'> | undefined = FACTORY_PRESETS.find((p) => p.id === id)
    if (!preset && !deps.decoy()) {
      const l = await loadInsertPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      preset = l.store.presets.find((p) => p.id === id)
    }
    if (!preset) return { ok: false, reason: 'That preset is not there.' }
    const file = await deps.pickExport(e, exportFileName(preset.name))
    if (!file) return CANCELED
    await exportInsertPresetFile(file, deps.crypto, preset)
    return { ok: true }
  }))
}
