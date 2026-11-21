// Board storage (4944b-CA-board-storage): profile-local files next to the profile's other protected data, NOT inside the
// project format. No Electron import: the caller passes the profile folder and CacheCrypto (same as trackPresetStore.ts).
// Reused helpers (audited): writeAtomic (./atomic, flushed temp + rename), encryptBuffer/decryptBuffer (./crypto), CacheCrypto.
// Layout in `<profile>/boards/`: `<id>.board.(json|enc)` + `<id>.board.prev.(json|enc)` (the previous version, kept on every
// save), `thumbs/<sha256>.enc` (sealed thumbnail bytes, always sealed), `index.enc` (sealed search index, never plain).
// A protected board, any thumbnail and the index are never written without the data key: no key = refused, nothing on disk.
// Ids/refs are validated names, never paths. A newer-format file is refused and never overwritten.

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { lstat, mkdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { loadBoard, saveVersion, validateBoard, type Board, type BoardIndexEntry, type SealedRef } from '../shared/documents/board'
import { writeAtomic } from './atomic'
import { decryptBuffer, encryptBuffer } from './crypto'
import type { CacheCrypto } from './pluginScanner'

export const MAX_BOARD_BYTES = 32 * 1024 * 1024
export const MAX_THUMB_BYTES = 8 * 1024 * 1024
const ID = /^[A-Za-z0-9_-]{1,64}$/
const REF = /^[0-9a-f]{64}$/

export type BoardSaveResult = { board: Board } | { refused: string }
export type BoardLoadResult = { board: Board; issues: { code: string; detail: string }[]; from: 'current' | 'previous' } | { refused: string }

const boardsDir = (dir: string): string => path.join(dir, 'boards')

/** Reads a regular file (no symlink, size capped); null when absent or unusable. */
async function readRegular(file: string, cap: number): Promise<Buffer | null> {
  try {
    const st = await lstat(file)
    if (st.isSymbolicLink() || !st.isFile() || st.size > cap) return null
    return await readFile(file)
  } catch {
    return null
  }
}

/** File for a board in the current format (enc when the profile is encrypted). */
function boardFiles(dir: string, id: string, encrypted: boolean): { cur: string; prev: string } {
  const ext = encrypted ? 'enc' : 'json'
  return { cur: path.join(boardsDir(dir), `${id}.board.${ext}`), prev: path.join(boardsDir(dir), `${id}.board.prev.${ext}`) }
}

function parse(buf: Buffer | null, crypto: CacheCrypto): unknown {
  if (!buf) return undefined
  try {
    const key = crypto.key()
    const text = crypto.encrypted() ? (key ? decryptBuffer(key, buf).toString('utf8') : null) : buf.toString('utf8').replace(/^﻿/, '')
    return text === null ? undefined : JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Newer-format file on disk (current or previous): such a file must never be overwritten. */
function isNewer(raw: unknown): boolean {
  const v = (raw as { formatVersion?: unknown } | undefined)?.formatVersion
  return typeof v === 'number' && v > 1
}

/**
 * Atomic versioned save. The previous on-disk version is copied to `.prev` first, then the new version is written (temp +
 * rename, sealed when the profile is encrypted). A protected board with no key, a locked profile, an invalid board and a
 * newer-format file on disk are refused; nothing is written then. Returns the board as stored (version + 1).
 */
export async function saveBoardFile(dir: string, crypto: CacheCrypto, board: Board): Promise<BoardSaveResult> {
  if (!ID.test(board.id)) return { refused: 'invalid-id' }
  const encrypted = crypto.encrypted()
  const key = encrypted ? crypto.key() : null
  if (encrypted && !key) return { refused: 'locked' }
  if (board.protected && !encrypted) return { refused: 'protected-needs-encryption' }
  if (validateBoard(board).some((i) => i.code === 'plaintext-thumbnail' || i.code === 'duplicate-card' || i.code === 'order-mismatch')) return { refused: 'invalid-board' }
  const { cur, prev } = boardFiles(dir, board.id, encrypted)
  const old = await readRegular(cur, MAX_BOARD_BYTES)
  if (old && isNewer(parse(old, crypto))) return { refused: 'newer-format' }
  const stored = saveVersion(board)
  const text = JSON.stringify(stored)
  if (Buffer.byteLength(text) > MAX_BOARD_BYTES) return { refused: 'too-large' }
  await mkdir(boardsDir(dir), { recursive: true })
  if (old) await writeAtomic(prev, old)
  await writeAtomic(cur, encrypted ? encryptBuffer(key!, Buffer.from(text, 'utf8')) : text)
  // The other format of this board (left by an older encryption state) is never left in the clear when sealing.
  if (encrypted) {
    const plain = boardFiles(dir, board.id, false)
    for (const f of [plain.cur, plain.prev]) if (existsSync(f)) await rm(f, { force: true })
  }
  return { board: stored }
}

/**
 * Loads a board. A damaged or half-written current file falls back to the kept previous version (`from: 'previous'`).
 * Newer-format, foreign-profile and locked boards are refused by loadBoard (the file is left untouched).
 */
export async function loadBoardFile(dir: string, crypto: CacheCrypto, id: string, profileId: string): Promise<BoardLoadResult> {
  if (!ID.test(id)) return { refused: 'invalid-id' }
  const encrypted = crypto.encrypted()
  if (encrypted && !crypto.key()) return { refused: 'locked' }
  const { cur, prev } = boardFiles(dir, id, encrypted)
  const ctx = { profileId, unlocked: !encrypted || !!crypto.key() }
  let missing = true
  for (const [file, from] of [[cur, 'current'], [prev, 'previous']] as const) {
    const raw = parse(await readRegular(file, MAX_BOARD_BYTES), crypto)
    if (raw === undefined) continue
    missing = false
    const r = loadBoard(raw, ctx)
    if ('refused' in r) {
      if (r.refused === 'invalid') continue // damaged shape: try the previous version
      return r
    }
    return { ...r, from }
  }
  return { refused: missing ? 'missing' : 'damaged' }
}

/** Seals thumbnail bytes (content-addressed). Refused without the data key: a thumbnail is never stored in the clear. */
export async function saveThumbnail(dir: string, crypto: CacheCrypto, bytes: Buffer): Promise<{ ref: SealedRef } | { refused: string }> {
  const key = crypto.key()
  if (!key) return { refused: crypto.encrypted() ? 'locked' : 'protected-needs-encryption' }
  if (bytes.length === 0 || bytes.length > MAX_THUMB_BYTES) return { refused: 'invalid-size' }
  const ref = createHash('sha256').update(bytes).digest('hex')
  await mkdir(path.join(boardsDir(dir), 'thumbs'), { recursive: true })
  await writeAtomic(path.join(boardsDir(dir), 'thumbs', `${ref}.enc`), encryptBuffer(key, bytes))
  return { ref: { sealed: true, ref } }
}

export async function loadThumbnail(dir: string, crypto: CacheCrypto, ref: SealedRef): Promise<Buffer | null> {
  const key = crypto.key()
  if (!key || ref?.sealed !== true || !REF.test(ref.ref)) return null
  const buf = await readRegular(path.join(boardsDir(dir), 'thumbs', `${ref.ref}.enc`), MAX_THUMB_BYTES + 1024)
  try {
    return buf ? decryptBuffer(key, buf) : null
  } catch {
    return null
  }
}

/** The profile-local search index is only ever stored sealed. No key = refused (it is rebuilt from the boards). */
export async function saveBoardIndex(dir: string, crypto: CacheCrypto, entries: BoardIndexEntry[]): Promise<{ ok: true } | { refused: string }> {
  const key = crypto.key()
  if (!key) return { refused: crypto.encrypted() ? 'locked' : 'protected-needs-encryption' }
  await mkdir(boardsDir(dir), { recursive: true })
  await writeAtomic(path.join(boardsDir(dir), 'index.enc'), encryptBuffer(key, Buffer.from(JSON.stringify(entries), 'utf8')))
  return { ok: true }
}

export async function loadBoardIndex(dir: string, crypto: CacheCrypto): Promise<BoardIndexEntry[]> {
  const key = crypto.key()
  const buf = key ? await readRegular(path.join(boardsDir(dir), 'index.enc'), MAX_BOARD_BYTES) : null
  if (!key || !buf) return []
  try {
    const v = JSON.parse(decryptBuffer(key, buf).toString('utf8'))
    return Array.isArray(v) ? (v as BoardIndexEntry[]) : []
  } catch {
    return []
  }
}
