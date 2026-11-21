// Per-profile FX presets (`fxpresets.json`, or `fxpresets.enc` while the profile's encryption is on): effect stacks,
// transition sets and looks. Same pattern as insertPresets.ts / trackPresetStore.ts: no Electron import; the caller passes
// the profile folder and the data key. Every file is untrusted: size-capped before reading, validated with the shared
// fxPresets rules, never clamped. A damaged store is never overwritten: it is renamed aside (kept) before a new store
// is written. Protected profiles: sealed with the data key; plaintext export refused.

import { existsSync } from 'node:fs'
import { lstat, readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  FX_PRESET_CAPS,
  addFxPreset,
  deleteFxPreset,
  emptyFxPresetStore,
  fxPresetFileText,
  parseFxPreset,
  parseFxPresetFile,
  parseFxPresetStore,
  previewFxPresetImport,
  renameFxPreset,
  type FxFileResult,
  type FxImportConflict,
  type FxPreset,
  type FxPresetStore,
  type FxStoreResult
} from '../shared/montage/fxPresets'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const FX_PRESETS_NAME = 'fxpresets'
/** Store size cap before reading + encryption overhead. */
export const MAX_FX_PRESET_STORE = FX_PRESET_CAPS.storeBytes

export type FxPresetLoad = { store: FxPresetStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const EXPORT_PROTECTED_MESSAGE = 'Presets of a protected profile cannot be exported to an unprotected file.'

const files = (dir: string): { enc: string; plain: string } => ({
  enc: path.join(dir, `${FX_PRESETS_NAME}.enc`),
  plain: path.join(dir, `${FX_PRESETS_NAME}.json`)
})

const insideDir = (file: string, dir: string): boolean =>
  path.dirname(path.resolve(file)).toLowerCase() === path.resolve(dir).toLowerCase()

async function regularSize(file: string, dir: string): Promise<number> {
  if (!insideDir(file, dir)) throw new Error('preset path is outside the profile folder')
  const st = await lstat(file)
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('preset file is not a regular file')
  if (st.size > MAX_FX_PRESET_STORE) throw new Error('preset file too large')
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

const readStore = async (file: string, dir: string, key: BufferKey, sealed: boolean): Promise<FxPresetStore | null> => {
  try {
    return parseFxPresetStore(await readRaw(file, dir, { encrypted: () => sealed, key: () => key }, sealed))
  } catch {
    return null
  }
}

/**
 * Turns this store's encryption on or off (storage.ts encryptAll/decryptAll). Copy over delete; an unreadable source is
 * left where it is (or sealed aside when turning encryption on).
 */
export async function convertFxPresets(dir: string, key: BufferKey, toEncrypted: boolean, now = Date.now()): Promise<void> {
  const { enc, plain } = files(dir)
  const src = toEncrypted ? plain : enc
  const dst = toEncrypted ? enc : plain
  if (!existsSync(src)) return
  const source = await readStore(src, dir, key, !toEncrypted)
  if (!source) {
    if (toEncrypted && existsSync(plain)) {
      try {
        await writeAtomic(path.join(dir, `${FX_PRESETS_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
        await rm(plain, { force: true })
      } catch {
        // Leave the source if seal fails — never delete plaintext without a sealed copy.
      }
    }
    return
  }
  const target = existsSync(dst) ? await readStore(dst, dir, key, toEncrypted) : null
  if (existsSync(dst) && !target) return
  const ids = new Set((target?.presets ?? []).map((p) => p.id))
  const merged = target
    ? parseFxPresetStore({ ...target, presets: [...target.presets, ...source.presets.filter((p) => !ids.has(p.id))] })
    : source
  if (!merged) {
    if (toEncrypted) {
      await writeAtomic(path.join(dir, `${FX_PRESETS_NAME}.damaged-${now}.json.enc`), encryptBuffer(key, await readFile(plain)))
      await rm(plain, { force: true })
    }
    return
  }
  const text = JSON.stringify(merged)
  await writeAtomic(dst, toEncrypted ? encryptBuffer(key, Buffer.from(text, 'utf8')) : text)
  await rm(src, { force: true })
}

/** Reads THIS profile's FX presets. Locked: nothing read. Damaged: empty + 'damaged'; the file stays. */
export async function loadFxPresets(dir: string, crypto: CacheCrypto): Promise<FxPresetLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyFxPresetStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  const key = crypto.key()
  if (!existsSync(file) && existsSync(encrypted ? plain : enc) && key) {
    await convertFxPresets(dir, key, encrypted).catch(() => undefined)
  }
  if (!existsSync(file)) {
    return { store: emptyFxPresetStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  }
  try {
    const store = parseFxPresetStore(await readRaw(file, dir, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyFxPresetStore(), state: 'damaged' }
  } catch {
    return { store: emptyFxPresetStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Protected profile: sealed with the data key and any plaintext copy removed. Locked: refused. A current
 * file that cannot be read as a valid store is renamed to `fxpresets.damaged-<time>.<ext>` first.
 */
export async function saveFxPresets(dir: string, crypto: CacheCrypto, store: FxPresetStore, now = Date.now()): Promise<void> {
  if (parseFxPresetStore(store) === null) throw new Error('The presets are not valid and were not saved.')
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
      if (regular && isEnc === encrypted) readable = parseFxPresetStore(await readRaw(file, dir, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    const aside = path.join(dir, `${FX_PRESETS_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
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

/** Reads one `montage-fx-preset` file the user picked. Size checked before any byte is read. */
export async function importFxPresetFile(file: string, newId: () => string): Promise<FxFileResult> {
  let size: number
  try {
    const st = await stat(file)
    if (!st.isFile()) return { ok: false, reason: 'The preset file could not be read.' }
    size = st.size
  } catch {
    return { ok: false, reason: 'The preset file could not be read.' }
  }
  if (size > FX_PRESET_CAPS.fileBytes) {
    return { ok: false, reason: `This preset file is too large (at most ${FX_PRESET_CAPS.fileBytes / 1024} KB).` }
  }
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return { ok: false, reason: 'The preset file could not be read.' }
  }
  return parseFxPresetFile(text, Math.max(size, Buffer.byteLength(text, 'utf8')), newId)
}

/** Writes one preset as a `montage-fx-preset` file. Refused while the profile is protected. */
export async function exportFxPresetFile(file: string, crypto: CacheCrypto, preset: FxPreset): Promise<void> {
  if (crypto.encrypted()) throw new Error(EXPORT_PROTECTED_MESSAGE)
  await writeAtomic(file, fxPresetFileText(preset))
}

export const exportFxFileName = (name: string): string =>
  `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || 'preset'}.json` // eslint-disable-line no-control-regex

// ---- IPC ------------------------------------------------------------------------------------------------------------------

export const FX_PRESET_CHANNELS = [
  'fxPresets:list',
  'fxPresets:save',
  'fxPresets:rename',
  'fxPresets:delete',
  'fxPresets:import',
  'fxPresets:export'
] as const

export interface FxPresetIpcDeps {
  decoy(): boolean
  dir(): string
  crypto: CacheCrypto
  newId(): string
  pickImport(e: unknown): Promise<string | null>
  pickExport(e: unknown, suggestedName: string): Promise<string | null>
}

export type FxPresetReply =
  | { ok: true; [k: string]: unknown }
  | { ok: false; reason: string; canceled?: true; conflicts?: FxImportConflict[]; preset?: FxPreset; needsConfirm?: true }

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const LOCKED: FxPresetReply = { ok: false, reason: 'Montage Mirage is locked.' }
const CANCELED: FxPresetReply = { ok: false, reason: '', canceled: true }

/**
 * fxPresets:* handlers. Every reply is `{ ok, reason }`; nothing throws to the renderer. Mutations run one at a time.
 * Decoy: nothing read or written (mutations reply ok without persistence). Locked: refused.
 * Import without confirm returns conflict preview when ids/names collide; confirm + optional replaceId writes.
 * Cross-profile sharing is only via explicit user export/import (no automatic lookup).
 */
export function registerFxPresetIpc(handle: Handle, deps: FxPresetIpcDeps): void {
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn)
    queue = run.catch(() => undefined)
    return run
  }
  const guard = (fn: (e: unknown, ...a: unknown[]) => Promise<FxPresetReply>) => async (e: unknown, ...a: unknown[]): Promise<FxPresetReply> => {
    try {
      return await fn(e, ...a)
    } catch (err) {
      return { ok: false, reason: (err as Error).message || 'The presets could not be changed.' }
    }
  }
  const mutate = (
    change: (store: FxPresetStore) => FxStoreResult | Promise<FxStoreResult>,
    extra: (store: FxPresetStore) => Record<string, unknown> = () => ({})
  ): Promise<FxPresetReply> =>
    serial(async () => {
      if (deps.decoy()) {
        const r = await change(emptyFxPresetStore())
        return r.ok ? { ok: true, ...extra(r.store) } : { ok: false, reason: r.reason }
      }
      const l = await loadFxPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const r = await change(l.store)
      if (!r.ok) return { ok: false, reason: r.reason }
      await saveFxPresets(deps.dir(), deps.crypto, r.store)
      return { ok: true, ...extra(r.store) }
    })

  handle(
    'fxPresets:list',
    guard(async () => {
      if (deps.decoy()) return { ok: true, state: 'new', presets: [] }
      const l = await loadFxPresets(deps.dir(), deps.crypto)
      return { ok: true, state: l.state, presets: l.store.presets }
    })
  )
  handle(
    'fxPresets:save',
    guard(async (_e, raw) => {
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return { ok: false, reason: 'These settings cannot be saved as a preset.' }
      }
      const id = deps.newId()
      const parsed = parseFxPreset({ ...(raw as Record<string, unknown>), id, version: 1 })
      if (!parsed) return { ok: false, reason: 'These settings cannot be saved as a preset.' }
      return mutate((s) => addFxPreset(s, parsed), (s) => ({
        preset: s.presets.find((p) => p.id === id)
      }))
    })
  )
  handle(
    'fxPresets:rename',
    guard(async (_e, idRaw, name) => {
      if (typeof idRaw !== 'string' || idRaw.length < 1 || idRaw.length > FX_PRESET_CAPS.id) {
        return { ok: false, reason: 'That preset is not there.' }
      }
      if (typeof name !== 'string' || name.length > 1024) {
        return { ok: false, reason: `A preset name has 1 to ${FX_PRESET_CAPS.name} characters.` }
      }
      return mutate((s) => renameFxPreset(s, idRaw, name))
    })
  )
  handle(
    'fxPresets:delete',
    guard(async (_e, idRaw) => {
      if (typeof idRaw !== 'string' || idRaw.length < 1 || idRaw.length > FX_PRESET_CAPS.id) {
        return { ok: false, reason: 'That preset is not there.' }
      }
      return mutate((s) => deleteFxPreset(s, idRaw))
    })
  )
  handle(
    'fxPresets:import',
    guard(async (e, opts) => {
      if (!deps.decoy() && deps.crypto.encrypted() && !deps.crypto.key()) return LOCKED
      const confirm = typeof opts === 'object' && opts !== null && (opts as { confirm?: unknown }).confirm === true
      const replaceId =
        typeof opts === 'object' && opts !== null && typeof (opts as { replaceId?: unknown }).replaceId === 'string'
          ? ((opts as { replaceId: string }).replaceId as string)
          : undefined
      const pending =
        typeof opts === 'object' && opts !== null && (opts as { preset?: unknown }).preset !== undefined
          ? parseFxPreset((opts as { preset: unknown }).preset)
          : null

      let preset: FxPreset | null = pending
      if (!preset) {
        const file = await deps.pickImport(e)
        if (!file) return CANCELED
        const f = await importFxPresetFile(file, deps.newId)
        if (!f.ok) return { ok: false, reason: f.reason }
        preset = f.preset
      }

      if (deps.decoy()) {
        return { ok: true, preset }
      }

      const l = await loadFxPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const conflicts = previewFxPresetImport(l.store, preset)
      if (conflicts.length && !confirm) {
        return {
          ok: false,
          reason: 'Import has conflicts; confirm to continue.',
          needsConfirm: true,
          conflicts,
          preset
        }
      }
      if (replaceId) {
        const r = addFxPreset(l.store, { ...preset, id: replaceId }, { replaceId })
        if (!r.ok) return { ok: false, reason: r.reason }
        await saveFxPresets(deps.dir(), deps.crypto, r.store)
        return { ok: true, preset: r.store.presets.find((p) => p.id === replaceId) }
      }
      // Fresh id: no conflict, or confirm with keep-both.
      const toAdd: FxPreset = { ...preset, id: deps.newId() }
      const r = addFxPreset(l.store, toAdd)
      if (!r.ok) return { ok: false, reason: r.reason }
      await saveFxPresets(deps.dir(), deps.crypto, r.store)
      return { ok: true, preset: r.store.presets.find((p) => p.id === toAdd.id) }
    })
  )
  handle(
    'fxPresets:export',
    guard(async (e, idRaw) => {
      if (typeof idRaw !== 'string' || idRaw.length < 1 || idRaw.length > FX_PRESET_CAPS.id) {
        return { ok: false, reason: 'That preset is not there.' }
      }
      if (deps.crypto.encrypted()) return { ok: false, reason: EXPORT_PROTECTED_MESSAGE }
      if (deps.decoy()) return { ok: false, reason: 'That preset is not there.' }
      const l = await loadFxPresets(deps.dir(), deps.crypto)
      if (l.state === 'locked') return LOCKED
      const preset = l.store.presets.find((p) => p.id === idRaw)
      if (!preset) return { ok: false, reason: 'That preset is not there.' }
      const file = await deps.pickExport(e, exportFxFileName(preset.name))
      if (!file) return CANCELED
      await exportFxPresetFile(file, deps.crypto, preset)
      return { ok: true }
    })
  )
}
