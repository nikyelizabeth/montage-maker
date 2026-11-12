// DAW-E4 per-profile plugin presets file (`pluginpresets.json`, or `pluginpresets.enc` while the profile's encryption
// is on). No Electron import: the caller passes the profile folder and the data key (same pattern as the plugin cache).
// Presets are opaque blobs: never interpreted or executed here; size-capped before parsing.
// A damaged or unreadable file is never overwritten: it is renamed aside (kept) before a new store is written.

import { existsSync } from 'node:fs'
import { readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { emptyPresetStore, parsePresetStore, PRESET_CAPS, type PresetStore } from '../shared/plugins/presets'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const PRESETS_NAME = 'pluginpresets'
/** File size cap before reading: the base64 blobs plus JSON and encryption overhead. */
export const MAX_PRESET_FILE = Math.ceil((PRESET_CAPS.totalBytes * 4) / 3) + 8 * 1024 * 1024

export type PresetLoad = { store: PresetStore; state: 'ok' | 'new' | 'damaged' | 'locked' }

const files = (dir: string): { enc: string; plain: string } => ({ enc: path.join(dir, `${PRESETS_NAME}.enc`), plain: path.join(dir, `${PRESETS_NAME}.json`) })

async function readRaw(file: string, crypto: CacheCrypto, encrypted: boolean): Promise<unknown> {
  if ((await stat(file)).size > MAX_PRESET_FILE) throw new Error('preset file too large')
  if (encrypted) {
    const key = crypto.key()
    if (!key) throw new Error('locked')
    return JSON.parse(decryptBuffer(key, await readFile(file)).toString('utf8'))
  }
  return JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, ''))
}

/** Reads THIS profile's presets. Locked: nothing read. Damaged (unreadable, too large, invalid): empty + 'damaged'; the file stays. */
export async function loadPresets(dir: string, crypto: CacheCrypto): Promise<PresetLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { store: emptyPresetStore(), state: 'locked' }
  const file = encrypted ? enc : plain
  if (!existsSync(file)) return { store: emptyPresetStore(), state: existsSync(encrypted ? plain : enc) ? 'damaged' : 'new' }
  try {
    const store = parsePresetStore(await readRaw(file, crypto, encrypted))
    return store ? { store, state: 'ok' } : { store: emptyPresetStore(), state: 'damaged' }
  } catch {
    return { store: emptyPresetStore(), state: 'damaged' }
  }
}

/**
 * Atomic write. Encrypted profiles: sealed with the data key and any plaintext copy removed. Locked: refused.
 * If the current file cannot be read as a valid store, it is renamed to `pluginpresets.damaged-<time>.<ext>` first.
 */
export async function savePresets(dir: string, crypto: CacheCrypto, store: PresetStore, now = Date.now()): Promise<void> {
  if (parsePresetStore(store) === null) throw new Error('The presets are not valid and were not saved.')
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) throw new Error('Montage Maker is locked.')
  for (const [file, isEnc] of [[enc, true], [plain, false]] as const) {
    if (!existsSync(file)) continue
    let readable = false
    try {
      if (isEnc === encrypted) readable = parsePresetStore(await readRaw(file, crypto, isEnc)) !== null
    } catch {
      readable = false
    }
    if (readable) continue
    // Damaged, or the other format's leftover from an encryption switch: kept aside, never dropped. While encryption
    // is on, a plaintext leftover is sealed into the aside copy and the plaintext removed (no plaintext stays on disk).
    const aside = path.join(dir, `${PRESETS_NAME}.damaged-${now}${isEnc ? '.enc' : encrypted ? '.json.enc' : '.json'}`)
    if (!isEnc && encrypted && (await stat(file)).size <= MAX_PRESET_FILE) {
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
