/**
 * Per-profile Live schedule store (BC-markers-schedule / SF-28).
 * Same sealed-file pattern as capture profiles: atomic write, damaged aside, locked refuse, newer-format refuse,
 * and newer-revision refuse when the client base revision is behind disk. Never stores stream keys or tokens.
 */
import { existsSync } from 'node:fs'
import { lstat, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import {
  emptyLiveScheduleDoc,
  parseLiveScheduleDoc,
  type LiveScheduleDoc
} from '../shared/live/schedule'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const LIVE_SCHEDULE_NAME = 'liveschedule'
export const MAX_LIVE_SCHEDULE_BYTES = 512 * 1024

export type LiveScheduleLoad =
  | { doc: LiveScheduleDoc; state: 'ok' | 'new' | 'damaged' | 'locked' }
  | { doc: LiveScheduleDoc; state: 'refused'; refused: 'newer-format' }

const files = (dir: string): { enc: string; plain: string; bak: string } => ({
  enc: path.join(dir, `${LIVE_SCHEDULE_NAME}.enc`),
  plain: path.join(dir, `${LIVE_SCHEDULE_NAME}.json`),
  bak: path.join(dir, `${LIVE_SCHEDULE_NAME}.bak`)
})

const insideDir = (file: string, dir: string): boolean =>
  path.dirname(path.resolve(file)).toLowerCase() === path.resolve(dir).toLowerCase()

async function regularSize(file: string, dir: string): Promise<number> {
  if (!insideDir(file, dir)) throw new Error('live schedule path is outside the profile folder')
  const st = await lstat(file)
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('live schedule file is not a regular file')
  if (st.size > MAX_LIVE_SCHEDULE_BYTES) throw new Error('live schedule file too large')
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

const parse = (raw: unknown): LiveScheduleDoc | null | { refused: 'newer-format' } => parseLiveScheduleDoc(raw)

export async function loadLiveSchedule(dir: string, crypto: CacheCrypto): Promise<LiveScheduleLoad> {
  const { enc, plain } = files(dir)
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { doc: emptyLiveScheduleDoc(), state: 'locked' }
  const file = encrypted ? enc : plain
  if (!existsSync(file)) return { doc: emptyLiveScheduleDoc(), state: 'new' }
  try {
    const parsed = parse(await readRaw(file, dir, crypto, encrypted))
    if (parsed && 'refused' in parsed) return { doc: emptyLiveScheduleDoc(), state: 'refused', refused: 'newer-format' }
    return parsed ? { doc: parsed, state: 'ok' } : { doc: emptyLiveScheduleDoc(), state: 'damaged' }
  } catch {
    return { doc: emptyLiveScheduleDoc(), state: 'damaged' }
  }
}

export type LiveScheduleSaveResult =
  | { ok: true; doc: LiveScheduleDoc }
  | { ok: false; error: string; refused?: 'newer-revision' | 'newer-format' | 'locked' }

/**
 * Atomic save with backup of the previous readable file.
 * `baseRevision` is the revision the client last loaded; if disk is newer, refuse (no overwrite).
 */
export async function saveLiveSchedule(
  dir: string,
  crypto: CacheCrypto,
  doc: LiveScheduleDoc,
  baseRevision: number,
  now = Date.now()
): Promise<LiveScheduleSaveResult> {
  const parsed = parse(doc)
  if (!parsed || 'refused' in parsed) {
    return { ok: false, error: 'The schedule is not valid and was not saved.', refused: parsed && 'refused' in parsed ? 'newer-format' : undefined }
  }
  const { enc, plain, bak } = files(dir)
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) return { ok: false, error: 'Montage Mirage is locked.', refused: 'locked' }

  const active = encrypted ? enc : plain
  if (existsSync(active)) {
    try {
      const onDisk = parse(await readRaw(active, dir, crypto, encrypted))
      if (onDisk && 'refused' in onDisk) {
        return { ok: false, error: 'A newer schedule format is on disk.', refused: 'newer-format' }
      }
      if (onDisk && onDisk.revision > baseRevision) {
        return { ok: false, error: 'A newer schedule is already saved.', refused: 'newer-revision' }
      }
      // Atomic backup of the last good file before replace.
      await writeAtomic(bak, await readFile(active))
    } catch {
      const aside = path.join(dir, `${LIVE_SCHEDULE_NAME}.damaged-${now}${encrypted ? '.enc' : '.json'}`)
      try {
        if (encrypted && key) await writeAtomic(aside, encryptBuffer(key, await readFile(active)))
        else await rename(active, aside)
      } catch {
        /* leave damaged in place if aside fails */
      }
    }
  }

  const next: LiveScheduleDoc = { ...parsed, updatedAt: now }
  const text = JSON.stringify(next)
  if (encrypted) {
    await writeAtomic(enc, encryptBuffer(key as BufferKey, Buffer.from(text, 'utf8')))
    await rm(plain, { force: true })
  } else {
    await writeAtomic(plain, text)
    await rm(enc, { force: true })
  }
  return { ok: true, doc: next }
}
