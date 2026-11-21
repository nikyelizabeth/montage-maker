/**
 * Applies a capture quick-trim recipe through the shared CaptureStore writer (CAP-trim-parity-budget).
 * Electron-free Node I/O only. Source capture is never rewritten; failure/cancel discards only the new id.
 */
import { open, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { decryptBuffer, encryptBuffer, type BufferKey } from './crypto'
import { crc32 } from './recordingStore'
import { CaptureStore, type CaptureJournal } from './captureStore'
import {
  segmentRangeForTrim,
  validateQuickTrim,
  type CaptureTrimRecipe,
  type CaptureTrimRequest
} from '../shared/captureTrim'

const MAGIC = Buffer.from('MMCAP1\0\0', 'latin1')
const HEADER = 12
const MAX_BODY = 16 * 1024 * 1024
const TRIM_FILE = 'trim.json'

export type ApplyQuickTrimResult =
  | { ok: true; journal: CaptureJournal; recipe: CaptureTrimRecipe }
  | { ok: false; notice: string }

async function writeAtomic(file: string, data: string | Buffer): Promise<void> {
  const tmp = `${file}.tmp`
  await writeFile(tmp, data)
  await rename(tmp, file)
}

async function readSegmentChunks(file: string, key: BufferKey | null): Promise<Uint8Array[]> {
  const buf = await readFile(file)
  if (buf.length < HEADER || !buf.subarray(0, 8).equals(MAGIC)) return []
  const out: Uint8Array[] = []
  let pos = HEADER
  while (pos + 4 <= buf.length) {
    const len = buf.readUInt32LE(pos)
    if (len < 4 || len > MAX_BODY || pos + 8 + len > buf.length) break
    const body = buf.subarray(pos + 4, pos + 4 + len)
    if (buf.readUInt32LE(pos + 4 + len) !== crc32(body)) break
    if (key) {
      try {
        const plain = decryptBuffer(key, body)
        out.push(new Uint8Array(plain.subarray(4)))
      } catch {
        break
      }
    } else {
      out.push(new Uint8Array(body.subarray(4)))
    }
    pos += 8 + len
  }
  return out
}

/**
 * Creates a NEW capture from the source's overlapping segments. Requires an explicit user action.
 * Protected sources keep encryption (locked profile refuses rather than writing plaintext).
 */
export async function applyQuickTrim(
  store: CaptureStore,
  req: CaptureTrimRequest,
  opts: { userInitiated: boolean; sourceDurationSec?: number } = { userInitiated: false }
): Promise<ApplyQuickTrimResult> {
  if (!opts.userInitiated) return { ok: false, notice: 'Trim starts only when you choose it.' }
  const v = validateQuickTrim(req)
  if (!v.ok) return v

  const scan = await store.scanOne(req.sourceId)
  if (!scan.journal) return { ok: false, notice: 'The capture journal is missing or damaged; nothing was changed.' }
  if (scan.journal.state !== 'stopped') return { ok: false, notice: 'Stop the recording before trimming it.' }
  if (scan.locked) return { ok: false, notice: 'This capture belongs to a locked profile.' }
  if (scan.journal.protected !== req.protected) {
    return { ok: false, notice: 'Protected captures stay encrypted; unlock the profile and try again.' }
  }

  const duration = opts.sourceDurationSec ?? req.sourceDurationSec
  const range = segmentRangeForTrim(scan.segments.length, duration, v.recipe.inSec, v.recipe.outSec)
  if (!range) return { ok: false, notice: 'This capture has no segments to trim.' }

  const prot = store.currentProtection()
  if (req.protected && (!prot.protected || !prot.key())) {
    return { ok: false, notice: 'The profile is locked; a protected trim cannot be saved.' }
  }

  const key: BufferKey | null = scan.journal.protected ? (prot.protected ? prot.key() : null) : null
  if (scan.journal.protected && !key) {
    return { ok: false, notice: 'The profile is locked; a protected trim cannot be saved.' }
  }

  const w = await store.begin(v.recipe.label)
  try {
    const dir = store.captureDir(req.sourceId)
    for (let i = range.from; i <= range.to; i++) {
      const seg = scan.segments[i]
      if (!seg) continue
      const file = path.join(dir, `s${seg.index}.mmcap`)
      try {
        await open(file, 'r').then((fh) => fh.close())
      } catch {
        continue
      }
      const chunks = await readSegmentChunks(file, key)
      for (const c of chunks) await w.write(c)
    }
    if (w.chunksWritten < 1) {
      await w.abandon()
      await store.discardCapture(w.id)
      return { ok: false, notice: 'Nothing could be copied into the trimmed capture.' }
    }
    // Sidecar recipe metadata only (no media pixels). Protected profiles seal it.
    const meta = JSON.stringify({
      format: 1,
      kind: 'quick-trim',
      sourceId: req.sourceId,
      inSec: v.recipe.inSec,
      outSec: v.recipe.outSec,
      durationSec: v.recipe.durationSec
    })
    const metaPath = path.join(store.captureDir(w.id), TRIM_FILE)
    if (prot.protected) {
      const k = prot.key()
      if (!k) {
        await w.abandon()
        await store.discardCapture(w.id)
        return { ok: false, notice: 'The profile is locked; a protected trim cannot be saved.' }
      }
      await writeAtomic(metaPath, encryptBuffer(k, Buffer.from(meta, 'utf8')))
    } else {
      await writeAtomic(metaPath, meta)
    }
    const journal = await w.finish()
    return { ok: true, journal, recipe: v.recipe }
  } catch (e) {
    await w.abandon()
    await store.discardCapture(w.id).catch(() => {})
    throw e
  }
}

/** Undo a successful apply: discards only the new capture. Source untouched. */
export async function undoQuickTrim(store: CaptureStore, newId: string): Promise<void> {
  await store.discardCapture(newId)
}
