// Versioned data-migration hook (requirements 2026-11-03 §7). The data folder records the data format version in
// `data-version.json`. When an update brings a newer format, each pending migration runs in order; before one that is not
// backward compatible the files it may change are copied to a dated folder next to them, the migration runs and is
// verified, and on any failure the copies are restored and the caller shows a recovery message with the backup location.
// The version is stamped only after a migration verified, so a failed one is retried at the next start (never half-applied).
// No Electron imports (tests run it directly). No migration exists yet: DATA_VERSION 1 is the baseline of every current folder.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'

/** The data format this build reads and writes. Raise it only together with an entry in `DATA_MIGRATIONS`. */
export const DATA_VERSION = 1
export const VERSION_FILE = 'data-version.json'

export interface DataMigration {
  id: string
  /** The data version this upgrades from; it produces `from + 1`. */
  from: number
  /** A change older builds cannot read: the affected files are backed up first. */
  incompatible: boolean
  /** Files (relative to the data folder, no folders) that `run` may change, create or delete. */
  files: string[]
  run(dir: string): Promise<void>
  /** An error text when the migrated data is not right, else null. */
  verify(dir: string): Promise<string | null>
}

/** Registered migrations, in order. Empty until a data format change is made (see docs/UPDATES-DATA-AND-SECURITY.md). */
export const DATA_MIGRATIONS: DataMigration[] = []

export type DataMigrationResult =
  | { status: 'current'; version: number }
  | { status: 'migrated'; from: number; to: number; backupDir?: string }
  /** The folder was written by a newer build: nothing was touched. */
  | { status: 'newer'; found: number; message: string }
  | { status: 'failed'; from: number; error: string; backupDir?: string; restored: boolean; message: string }

export interface DataMigrationOptions {
  dir: string
  migrations?: DataMigration[]
  current?: number
  now?: () => number
  /** Test hook, called at named points; throwing simulates a failure there. */
  fault?: (point: string) => void | Promise<void>
}

interface BackupManifest {
  version: 1
  files: Array<{ name: string; existed: boolean; sha256?: string; size?: number }>
}

const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

/** The recorded data version; a folder without the file (every folder from before this existed) is the baseline, 1. */
export async function readDataVersion(dir: string): Promise<number> {
  try {
    const j = JSON.parse((await readFile(path.join(dir, VERSION_FILE), 'utf8')).replace(/^﻿/, '')) as { version?: unknown }
    return typeof j.version === 'number' && Number.isInteger(j.version) && j.version >= 1 ? j.version : 1
  } catch {
    return 1
  }
}

const writeVersion = (dir: string, version: number): Promise<void> => writeAtomic(path.join(dir, VERSION_FILE), JSON.stringify({ version }, null, 2))

/** Only plain relative file names inside the data folder are ever backed up or restored. */
function safeName(dir: string, name: string): string {
  const full = path.resolve(dir, name)
  if (path.isAbsolute(name) || path.relative(dir, full).startsWith('..') || name.includes('..')) throw new Error(`Unsafe file name in migration: ${name}`)
  return full
}

export const backupFolderName = (from: number, to: number, at: number): string => `update-backup-v${from}-to-v${to}-${new Date(at).toISOString().replace(/[:.]/g, '-')}`

async function makeBackup(dir: string, backupDir: string, files: string[]): Promise<void> {
  await mkdir(backupDir, { recursive: true })
  const manifest: BackupManifest = { version: 1, files: [] }
  for (const name of files) {
    const live = safeName(dir, name)
    if (!existsSync(live)) {
      manifest.files.push({ name, existed: false })
      continue
    }
    const bytes = await readFile(live)
    await mkdir(path.dirname(path.join(backupDir, name)), { recursive: true })
    // Atomic and fsynced: the manifest below vouches for these bytes, so a power cut must not leave it pointing at short copies (RH-1).
    await writeAtomic(path.join(backupDir, name), bytes)
    manifest.files.push({ name, existed: true, sha256: sha(bytes), size: bytes.length })
  }
  await writeAtomic(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
}

/** Puts every backed-up file back exactly (and removes files the migration created). Returns an error text or null. */
export async function restoreBackup(dir: string, backupDir: string): Promise<string | null> {
  try {
    const m = JSON.parse(await readFile(path.join(backupDir, 'manifest.json'), 'utf8')) as BackupManifest
    if (!m || m.version !== 1 || !Array.isArray(m.files)) return 'The backup list is unreadable.'
    // Every backed-up file is read and checked first, so a damaged backup changes nothing (all or nothing).
    const saved = new Map<string, Buffer>()
    for (const f of m.files) {
      safeName(dir, f.name)
      if (!f.existed) continue
      const bytes = await readFile(path.join(backupDir, f.name))
      if (sha(bytes) !== f.sha256) return `${f.name} in the backup is damaged.`
      saved.set(f.name, bytes)
    }
    for (const f of m.files) {
      const live = safeName(dir, f.name)
      if (!f.existed) await rm(live, { force: true })
      else await writeAtomic(live, saved.get(f.name)!)
    }
    return null
  } catch (e) {
    return (e as Error).message
  }
}

export const recoveryMessage = (error: string, backupDir: string | undefined, restored: boolean): string =>
  restored
    ? `Montage Maker could not update its saved data to the new format (${error}). Your data was put back exactly as it was, and nothing was lost. ` +
      `A copy of the files is kept in:\n${backupDir}\nYou can keep using this version; the update will be tried again next time. If the problem continues, contact support and keep that folder.`
    : `Montage Maker could not update its saved data to the new format (${error}), and could not put everything back automatically. ` +
      `A copy of the original files is kept in:\n${backupDir ?? '(none could be made)'}\nDo not delete that folder. To restore by hand, close Montage Maker and copy the files from it over the same-named files in the data folder.`

/** Brings the data folder up to `current`. Never throws; reports what happened. */
export async function runDataMigrations(o: DataMigrationOptions): Promise<DataMigrationResult> {
  const current = o.current ?? DATA_VERSION
  const migrations = o.migrations ?? DATA_MIGRATIONS
  const now = o.now ?? Date.now
  const fault = async (p: string): Promise<void> => void (await o.fault?.(p))
  let version = await readDataVersion(o.dir)
  if (version > current) {
    return {
      status: 'newer',
      found: version,
      message: 'This data was saved by a newer version of Montage Maker. This version has not changed it. Install the newer version (or restore an older copy of the data) to continue.'
    }
  }
  const start = version
  let backupDir: string | undefined
  while (version < current) {
    const mig = migrations.find((m) => m.from === version)
    if (!mig) {
      // No step for this version: the format did not change in an incompatible way, so only the number moves.
      version += 1
      continue
    }
    let dirForThis: string | undefined
    try {
      if (mig.incompatible) {
        dirForThis = path.join(o.dir, backupFolderName(version, version + 1, now()))
        await makeBackup(o.dir, dirForThis, mig.files)
        backupDir = dirForThis
      }
      await fault('before-run')
      await mig.run(o.dir)
      await fault('after-run')
      const bad = await mig.verify(o.dir)
      if (bad) throw new Error(bad)
      // Inside the try: a full disk here must restore the files too, not escape ("never throws").
      await writeVersion(o.dir, version + 1)
    } catch (err) {
      const error = (err as Error).message || String(err)
      const restoreErr = dirForThis ? await restoreBackup(o.dir, dirForThis) : 'no backup was made for this step'
      const restored = !!dirForThis && restoreErr === null
      return { status: 'failed', from: version, error, ...(dirForThis ? { backupDir: dirForThis } : {}), restored, message: recoveryMessage(error, dirForThis, restored) }
    }
    version += 1
  }
  if (version !== start || !existsSync(path.join(o.dir, VERSION_FILE))) await writeVersion(o.dir, version).catch(() => {})
  return version === start ? { status: 'current', version } : { status: 'migrated', from: start, to: version, ...(backupDir ? { backupDir } : {}) }
}
