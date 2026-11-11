import { mkdir, readFile, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'

/**
 * Named and automatic project snapshots (UX-never-lose-work, checkpoint 4).
 * Folder-parameterised and byte-level: a snapshot is a verbatim copy of the COMMITTED project file
 * (so a sealed/encrypted file stays sealed; `seal` lets the caller wrap a plain copy while app
 * encryption is on). Restore is copy-forward: the current file is snapshotted first, then replaced
 * atomically; no snapshot is ever deleted by a restore, and the last committed file is never
 * overwritten by anything except an explicit restore or a normal save.
 */
import type { SnapshotInfo, SnapshotKind } from '../shared/snapshotTypes'
export type { SnapshotInfo, SnapshotKind }

const KINDS: readonly SnapshotKind[] = ['save', 'hourly', 'before-operation', 'manual', 'before-restore']
// <iso-with-dashes>_<kind>[_<n>].json|enc ; the label lives in a sidecar so file names never carry text the user typed
const NAME = /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z)_(save|hourly|before-operation|manual|before-restore)_(\d+)\.(json|enc)$/

export interface SnapshotOptions {
  now?: number
  label?: string
  /** wraps plain bytes (app encryption on); return null to keep the bytes as they are */
  seal?: (plain: Buffer) => Buffer | null
  /** an already sealed buffer is copied as is */
  isSealed?: (buf: Buffer) => boolean
}

const stamp = (t: number): string => new Date(t).toISOString().replace(/[:.]/g, '-')
const timeOf = (s: string): number => Date.parse(s.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/, 'T$1:$2:$3.$4Z'))

/** Copies the project file's current bytes into `dir`. Null when there is no file or it is empty. */
export async function createSnapshot(file: string, dir: string, kind: SnapshotKind, opts: SnapshotOptions = {}): Promise<SnapshotInfo | null> {
  const buf = await readFile(file).catch(() => null)
  if (!buf || buf.length === 0) return null
  await mkdir(dir, { recursive: true })
  const now = opts.now ?? Date.now()
  const already = opts.isSealed?.(buf) ?? false
  const wrapped = already ? null : (opts.seal?.(buf) ?? null)
  const sealed = already || wrapped !== null
  const ext = sealed ? 'enc' : 'json'
  let name = ''
  // wx: two snapshots in one millisecond never overwrite each other
  for (let n = 1; n < 1000; n++) {
    name = `${stamp(now)}_${kind}_${n}.${ext}`
    try {
      await writeFile(path.join(dir, name), wrapped ?? buf, { flag: 'wx' })
      break
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || n === 999) throw e
    }
  }
  const label = (opts.label ?? '').trim().slice(0, 80)
  if (label) await writeAtomic(path.join(dir, `${name}.label`), label)
  return { id: name, kind, label, time: now, bytes: (wrapped ?? buf).length, sealed }
}

/** Newest first. Unrecognised files in the folder are ignored, never touched. */
export async function listSnapshots(dir: string): Promise<SnapshotInfo[]> {
  const out: SnapshotInfo[] = []
  for (const n of await readdir(dir).catch(() => [] as string[])) {
    const m = NAME.exec(n)
    if (!m) continue
    const s = await stat(path.join(dir, n)).catch(() => null)
    if (!s?.isFile()) continue
    const label = (await readFile(path.join(dir, `${n}.label`), 'utf8').catch(() => '')).trim()
    out.push({ id: n, kind: m[2] as SnapshotKind, label, time: timeOf(m[1]), bytes: s.size, sealed: m[4] === 'enc' })
  }
  return out.sort((a, b) => b.time - a.time || (a.id < b.id ? 1 : -1))
}

/** Automatic snapshots only: newest `keep` automatic ones stay; manual and before-restore snapshots are never pruned. */
export async function pruneSnapshots(dir: string, keep: number): Promise<number> {
  const auto = (await listSnapshots(dir)).filter((s) => s.kind !== 'manual' && s.kind !== 'before-restore')
  let removed = 0
  for (const s of auto.slice(Math.max(1, Math.floor(keep)))) {
    await rm(path.join(dir, s.id), { force: true })
    await rm(path.join(dir, `${s.id}.label`), { force: true })
    removed++
  }
  return removed
}

/** True when the newest automatic hourly/save snapshot is older than `gapMs` (or none exists). */
export async function hourlyDue(dir: string, now = Date.now(), gapMs = 3_600_000): Promise<boolean> {
  const newest = (await listSnapshots(dir)).find((s) => s.kind === 'hourly')
  return !newest || now - newest.time >= gapMs
}

/**
 * Copy-forward restore: snapshots the current file as 'before-restore' first (so the restore itself is
 * undoable), then atomically replaces the file with the snapshot's bytes. A snapshot name that is not in
 * this folder is refused. If the pre-restore snapshot cannot be written, nothing is replaced.
 */
export async function restoreSnapshot(file: string, dir: string, id: string, opts: SnapshotOptions = {}): Promise<{ restored: SnapshotInfo; undo: SnapshotInfo | null }> {
  if (id !== path.basename(id)) throw new Error('That snapshot does not belong to this project.')
  const restored = (await listSnapshots(dir)).find((s) => s.id === id)
  if (!restored) throw new Error('That snapshot does not belong to this project.')
  const bytes = await readFile(path.join(dir, id))
  // REVIEW-1.6.9: a plain snapshot taken before app encryption was turned on is sealed on the way back, so a restore
  // never puts a plaintext project file into an encrypted profile.
  const out = opts.isSealed?.(bytes) ? bytes : (opts.seal?.(bytes) ?? bytes)
  const undo = await createSnapshot(file, dir, 'before-restore', opts)
  await writeAtomic(file, out)
  return { restored, undo }
}

export interface SealPlainOps {
  /** wraps plain bytes with the app key */
  seal: (plain: Buffer) => Buffer
  /** unwraps a sealed buffer (throws when it cannot) — used to verify the sealed copy before the plain one goes */
  open: (sealed: Buffer) => Buffer
  /** true for bytes that are already sealed (app key or a project's own password): left untouched */
  isSealed: (buf: Buffer) => boolean
}

/**
 * Copy-over-delete: `<stem>.json` becomes `<stem>.enc`. The sealed copy is written (never over an existing
 * file), read back and verified to open to the same bytes; only then is the plain copy removed. A `.label`
 * sidecar moves with it and the modification time is kept (rolling-backup retention orders by mtime).
 * On any failure the plain copy is kept and a half-written sealed copy is removed.
 */
export async function sealPlainCopy(jsonPath: string, ops: SealPlainOps): Promise<'sealed' | 'skipped' | 'failed'> {
  if (!jsonPath.endsWith('.json')) return 'skipped'
  const encPath = `${jsonPath.slice(0, -5)}.enc`
  let wrote = false
  try {
    const plain = await readFile(jsonPath)
    if (ops.isSealed(plain)) return 'skipped'
    const st = await stat(jsonPath)
    await writeFile(encPath, ops.seal(plain), { flag: 'wx' })
    wrote = true
    if (!ops.open(await readFile(encPath)).equals(plain)) throw new Error('sealed copy does not match')
    await utimes(encPath, st.atime, st.mtime)
    const label = await readFile(`${jsonPath}.label`, 'utf8').catch(() => null)
    if (label !== null) await writeAtomic(`${encPath}.label`, label)
    await rm(jsonPath, { force: true })
    if (label !== null) await rm(`${jsonPath}.label`, { force: true })
    return 'sealed'
  } catch {
    if (wrote) await rm(encPath, { force: true }).catch(() => {})
    return 'failed'
  }
}

/**
 * When app encryption is turned on: seals every plain snapshot under `root` (`backups/snapshots/<pathhash>/`)
 * with copy-over-delete (see sealPlainCopy). Files that are not snapshots are never touched.
 */
export async function sealPlainSnapshots(root: string, ops: SealPlainOps): Promise<{ sealed: number; failed: number }> {
  let sealed = 0, failed = 0
  for (const sub of await readdir(root).catch(() => [] as string[])) {
    const dir = path.join(root, sub)
    if (!(await stat(dir).catch(() => null))?.isDirectory()) continue
    for (const n of await readdir(dir).catch(() => [] as string[])) {
      const m = NAME.exec(n)
      if (!m || m[4] !== 'json') continue
      const r = await sealPlainCopy(path.join(dir, n), ops)
      if (r === 'sealed') sealed++
      else if (r === 'failed') failed++
    }
  }
  return { sealed, failed }
}

export const isSnapshotKind =(v: unknown): v is SnapshotKind => typeof v === 'string' && (KINDS as readonly string[]).includes(v)
