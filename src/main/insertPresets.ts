// Per-profile user presets of the built-in effects (`insertpresets.json`, or `insertpresets.enc` while the profile's
// encryption is on), plus import/export of a single `montage-insert-preset` file. No Electron import: the caller passes the
// profile folder and the data key (same pattern as pluginPresets.ts). Every file is untrusted: size-capped before reading,
// validated with the shared insert rules (src/shared/audioInserts.ts), never clamped. A damaged store is never overwritten:
// it is renamed aside (kept) before a new store is written.

import { existsSync } from 'node:fs'
import { readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  MAX_PRESET_FILE_BYTES,
  USER_PRESET_CAPS,
  emptyInsertPresetStore,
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
  if (crypto.encrypted()) throw new Error('Presets of a protected profile cannot be exported to an unprotected file.')
  await writeAtomic(file, presetFileText(preset))
}
