// Adoption of the existing data folder as profile 1 (plan section 7). Additive only: the registry and `profile-meta.json`
// are added; nothing in the data folder is moved or rewritten. A state file (`migration.json`, in the registry root)
// records each step so a crash ends in `done` or `rolled-back` at the next start. No Electron imports (tests run it directly).
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { copyFile, mkdir, readFile, readdir, rm, rmdir, stat, statfs, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { tryAcquire } from './ipcLock'
import { ProfileRegistry, type RegistryOptions } from './profileRegistry'
import { cleanDisplayName } from '../shared/profiles'

export type MigrationStep = 'started' | 'registry-written' | 'profile-meta-written' | 'verified' | 'done' | 'rolled-back'

export interface MigrationState {
  version: 1
  step: MigrationStep
  id: string
  dataDir: string
  /** Folder name (inside the registry root) of the backup of the small critical files. */
  backupDir: string
  /** The registry root existed before the migration (then it is never removed as a whole). */
  rootExisted: boolean
  at: number
}

interface Manifest {
  version: 1
  files: Array<{ name: string; sha256: string; size: number }>
}

/** Small, critical files in the data folder that are backed up and compared (never media, never the Library). */
export const CRITICAL_FILES = [
  'vault.json', 'vault.json.bak', 'vault.pre-argon2.json', 'security.json', 'security-log.bin', 'security-pending.bin',
  'profile.json', 'library.json', 'settings.json', 'settings.enc', 'jobs.json', 'jobs.enc', 'session.json', 'session.enc'
]

const STATE_FILE = 'migration.json'
const META_FILE = 'profile-meta.json'
const FINAL: MigrationStep[] = ['done', 'rolled-back']

export interface MigrationOptions {
  /** The existing data folder (profile 1's folder). */
  dataDir: string
  /** Registry root (`<data folder> Profiles`). */
  root: string
  registry?: RegistryOptions
  /** True when another live process is using the data folder (the caller ignores its own pipe). */
  inUse?: () => Promise<boolean>
  /** Existing Library / outputs folders that must still resolve. */
  mustExist?: string[]
  /** Free bytes on the volume of the registry root (tests); default reads the disk. */
  freeBytes?: () => Promise<number>
  /** Test hook, called before and after each step; throwing `Crash` stops without any cleanup (a killed process). */
  fault?: (point: string) => void | Promise<void>
  now?: () => number
}

/** Thrown by a fault hook to simulate the process being killed: the migration stops where it is, with no rollback. */
export class Crash extends Error {
  constructor(point: string) {
    super(`crash at ${point}`)
    this.name = 'Crash'
  }
}

export type MigrationResult =
  | { ok: true; id: string; backupDir: string }
  | { ok: false; error: string; rolledBack?: boolean }

const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

/** Start-up (synchronous): the state when a migration did not finish, else null. A plain start then runs in legacy mode until recovery. */
export function pendingMigrationSync(root: string): MigrationState | null {
  try {
    const st = JSON.parse(readFileSync(path.join(root, STATE_FILE), 'utf8')) as MigrationState
    return st && st.version === 1 && !FINAL.includes(st.step) ? st : null
  } catch {
    // An unreadable state file next to a registry is treated as unfinished (rolled back at recovery).
    if (!existsSync(path.join(root, STATE_FILE)) || existsSync(path.join(root, 'profiles.bin'))) return null
    return ({ version: 1, step: 'started', id: '', dataDir: '', backupDir: '', rootExisted: true, at: 0 } as MigrationState)
  }
}

async function readState(root: string): Promise<MigrationState | null> {
  try {
    const st = JSON.parse(await readFile(path.join(root, STATE_FILE), 'utf8')) as MigrationState
    return st && st.version === 1 ? st : null
  } catch {
    return null
  }
}

const saveState = (root: string, st: MigrationState): Promise<void> => writeAtomic(path.join(root, STATE_FILE), JSON.stringify(st, null, 2))

async function present(dataDir: string): Promise<string[]> {
  const out: string[] = []
  for (const n of CRITICAL_FILES) if (existsSync(path.join(dataDir, n))) out.push(n)
  return out
}

/** Profile 1's name: `profile.json` (read only), else "Me". */
function profileName(dataDir: string): string {
  try {
    const raw = JSON.parse(readFileSync(path.join(dataDir, 'profile.json'), 'utf8').replace(/^﻿/, '')) as { profile?: { displayName?: unknown } }
    return cleanDisplayName(raw.profile?.displayName) ?? 'Me'
  } catch {
    return 'Me'
  }
}

async function vaultReadable(dataDir: string): Promise<boolean> {
  const vault = path.join(dataDir, 'vault.json')
  const candidates = [vault, `${vault}.bak`].filter((f) => existsSync(f))
  if (!candidates.length) return true // no app lock set up
  for (const f of candidates) {
    try {
      const j = JSON.parse((await readFile(f, 'utf8')).replace(/^﻿/, '')) as unknown
      if (j && typeof j === 'object') return true
    } catch {
      // try the next copy
    }
  }
  return false
}

/** No writes except the throwaway probe in the registry root. Returns an error text, or null when the migration may start. */
async function preflight(o: MigrationOptions, files: string[]): Promise<string | null> {
  if (!existsSync(o.dataDir)) return 'The data folder does not exist.'
  if (existsSync(path.join(o.root, 'profiles.bin')) || existsSync(path.join(o.dataDir, META_FILE))) return 'Profiles are already set up.'
  if (o.inUse && (await o.inUse())) return 'Another Montage Maker window is using this data. Close it and try again.'
  if (!(await vaultReadable(o.dataDir))) return 'The app lock file cannot be read, so nothing was changed.'
  for (const p of o.mustExist ?? []) if (!existsSync(p)) return `The folder ${p} cannot be found.`
  let need = 1024 * 1024
  for (const n of files) need += 2 * (await stat(path.join(o.dataDir, n))).size
  let free = Infinity
  try {
    if (o.freeBytes) free = await o.freeBytes()
    else {
      await mkdir(o.root, { recursive: true })
      const s = await statfs(o.root)
      free = Number(s.bavail) * Number(s.bsize)
    }
  } catch {
    // unknown: the write probe below still catches a full or read-only disk
  }
  if (free < need) return 'There is not enough free disk space for the safety copy.'
  try {
    await mkdir(o.root, { recursive: true })
    const probe = path.join(o.root, `.write-test-${randomBytes(4).toString('hex')}`)
    await writeFile(probe, 'x')
    await rm(probe, { force: true })
  } catch {
    return 'The profile folder cannot be written to.'
  }
  return null
}

async function backup(o: MigrationOptions, backupPath: string, files: string[]): Promise<void> {
  await mkdir(backupPath, { recursive: true })
  const manifest: Manifest = { version: 1, files: [] }
  for (const n of files) {
    const bytes = await readFile(path.join(o.dataDir, n))
    await writeFile(path.join(backupPath, n), bytes)
    manifest.files.push({ name: n, sha256: sha(bytes), size: bytes.length })
  }
  await writeAtomic(path.join(backupPath, 'manifest.json'), JSON.stringify(manifest, null, 2))
}

async function readManifest(backupPath: string): Promise<Manifest | null> {
  try {
    const m = JSON.parse(await readFile(path.join(backupPath, 'manifest.json'), 'utf8')) as Manifest
    return m && m.version === 1 && Array.isArray(m.files) ? m : null
  } catch {
    return null
  }
}

/** Checks everything the profile process will rely on. Returns an error text or null. */
async function verify(o: MigrationOptions, st: MigrationState): Promise<string | null> {
  const reg = new ProfileRegistry(o.root, o.registry)
  const e = (await reg.peekVisible()).find((v) => v.id === st.id)
  if (!e || e.location !== st.dataDir || !e.isAdmin) return 'The profile list does not contain the first profile.'
  try {
    const meta = JSON.parse(await readFile(path.join(o.dataDir, META_FILE), 'utf8')) as { id?: string }
    if (meta.id !== st.id) return 'The profile marker does not match.'
  } catch {
    return 'The profile marker is missing.'
  }
  if (!(await vaultReadable(o.dataDir))) return 'The app lock file can no longer be read.'
  const backupPath = path.join(o.root, st.backupDir)
  const m = await readManifest(backupPath)
  if (!m) return 'The safety copy is incomplete.'
  for (const f of m.files) {
    let live: Buffer
    try {
      live = await readFile(path.join(o.dataDir, f.name))
    } catch {
      return `${f.name} is missing.`
    }
    if (sha(live) !== f.sha256) return `${f.name} changed during the migration.`
  }
  return null
}

/** Removes what the migration added and restores any backed-up file whose bytes changed. Idempotent. */
async function rollback(o: MigrationOptions, st: MigrationState): Promise<void> {
  for (const n of ['profiles.bin', 'profiles.bin.bak', 'profiles.bin.new']) await rm(path.join(o.root, n), { force: true })
  await rm(path.join(o.dataDir, META_FILE), { force: true })
  const backupPath = path.join(o.root, st.backupDir)
  const m = st.backupDir ? await readManifest(backupPath) : null
  if (m) {
    for (const f of m.files) {
      const live = path.join(o.dataDir, f.name)
      let cur: Buffer | null = null
      try {
        cur = await readFile(live)
      } catch {
        // missing: restore
      }
      if (!cur || sha(cur) !== f.sha256) {
        const saved = await readFile(path.join(backupPath, f.name))
        if (sha(saved) === f.sha256) await writeAtomic(live, saved)
      }
    }
  }
  // Decoy folders made by the registry are empty folders with a 16-hex name.
  try {
    for (const d of await readdir(o.root, { withFileTypes: true })) {
      if (d.isDirectory() && /^[0-9a-f]{16}$/.test(d.name) && !(await readdir(path.join(o.root, d.name))).length) await rmdir(path.join(o.root, d.name))
    }
  } catch {
    // root missing: nothing to clean
  }
  await saveState(o.root, { ...st, step: 'rolled-back', at: (o.now ?? Date.now)() })
}

/** Runs the steps from the recorded one; each step is repeatable, so recovery uses this too. */
async function run(o: MigrationOptions, st: MigrationState): Promise<void> {
  const f = async (p: string): Promise<void> => void (await o.fault?.(p))
  const reg = new ProfileRegistry(o.root, o.registry)
  if (st.step === 'started') {
    await f('before-registry')
    if (!(await reg.peekVisible()).some((v) => v.id === st.id)) {
      await reg.init()
      await f('mid-registry')
      await reg.addVisible({ id: st.id, displayName: profileName(o.dataDir), location: st.dataDir, isAdmin: true, visibility: 'always' })
    }
    st = { ...st, step: 'registry-written' }
    await saveState(o.root, st)
    await f('after-registry')
  }
  if (st.step === 'registry-written') {
    await f('before-meta')
    await writeAtomic(path.join(o.dataDir, META_FILE), JSON.stringify({ version: 1, id: st.id, isAdmin: true, visibility: 'always' }, null, 2))
    st = { ...st, step: 'profile-meta-written' }
    await saveState(o.root, st)
    await f('after-meta')
  }
  if (st.step === 'profile-meta-written') {
    await f('before-verify')
    const bad = await verify(o, st)
    if (bad) throw new Error(bad)
    st = { ...st, step: 'verified' }
    await saveState(o.root, st)
    await f('after-verify')
  }
  if (st.step === 'verified') {
    await saveState(o.root, { ...st, step: 'done', at: (o.now ?? Date.now)() })
    await f('after-done')
  }
}

/** Lazy adoption: first "Set up profiles". Ends in `done` (profile 1 is slot 0) or with nothing changed. */
export async function migrate(o: MigrationOptions): Promise<MigrationResult> {
  const lock = await tryAcquire(`mm-migration-${createHash('sha256').update(path.resolve(o.root).toLowerCase()).digest('hex').slice(0, 16)}`)
  if (!lock) return { ok: false, error: 'A set-up is already running.' }
  try {
    const files = await present(o.dataDir)
    const rootExisted = existsSync(o.root)
    const bad = await preflight(o, files)
    if (bad) return { ok: false, error: bad }
    const now = (o.now ?? Date.now)()
    const st: MigrationState = {
      version: 1, step: 'started', id: randomBytes(8).toString('hex'), dataDir: o.dataDir,
      backupDir: `migration-backup-${new Date(now).toISOString().replace(/[:.]/g, '-')}`, rootExisted, at: now
    }
    try {
      await mkdir(o.root, { recursive: true })
      await saveState(o.root, st)
      await o.fault?.('after-started')
      await backup(o, path.join(o.root, st.backupDir), files)
      await o.fault?.('after-backup')
      await run(o, st)
      return { ok: true, id: st.id, backupDir: path.join(o.root, st.backupDir) }
    } catch (err) {
      if (err instanceof Crash) throw err
      // Past the commit point (state `done`) nothing is undone.
      if ((await readState(o.root))?.step === 'done') return { ok: true, id: st.id, backupDir: path.join(o.root, st.backupDir) }
      try {
        await rollback(o, st)
        return { ok: false, error: `The set-up was undone, nothing changed: ${(err as Error).message}`, rolledBack: true }
      } catch (e2) {
        return { ok: false, error: `The set-up could not be finished or undone (${(e2 as Error).message}); it will be retried at the next start.` }
      }
    }
  } finally {
    await lock.release()
  }
}

/**
 * Start-up recovery: a state other than done/rolled-back. A set-up that got as far as writing the registry is
 * completed when everything verifies; anything earlier, or any failure, is rolled back.
 */
export async function recoverMigration(o: MigrationOptions): Promise<'none' | 'done' | 'rolled-back' | 'failed'> {
  const st = await readState(o.root)
  if (existsSync(path.join(o.root, STATE_FILE)) && !st) {
    // An unreadable state file next to a live registry must never trigger a rollback (it would delete every profile
    // and restore stale vault files): keep the registry and mark the state done.
    if (existsSync(path.join(o.root, 'profiles.bin'))) {
      try {
        await saveState(o.root, { version: 1, step: 'done', id: '', dataDir: o.dataDir, backupDir: '', rootExisted: true, at: Date.now() })
      } catch {
        /* leave the file; the registry is kept either way */
      }
      return 'none'
    }
    // No registry: undo what can be undone from the newest backup folder.
    const dirs = (await readdir(o.root)).filter((n) => n.startsWith('migration-backup-')).sort()
    const synthetic: MigrationState = { version: 1, step: 'started', id: '', dataDir: o.dataDir, backupDir: dirs[dirs.length - 1] ?? '', rootExisted: true, at: 0 }
    try {
      await rollback(o, synthetic)
      return 'rolled-back'
    } catch {
      return 'failed'
    }
  }
  if (!st || FINAL.includes(st.step)) return 'none'
  const lock = await tryAcquire(`mm-migration-${createHash('sha256').update(path.resolve(o.root).toLowerCase()).digest('hex').slice(0, 16)}`)
  if (!lock) return 'failed'
  try {
    const cur = { ...st, dataDir: st.dataDir || o.dataDir }
    try {
      if (cur.step === 'started') throw new Error('unfinished before the registry was written')
      await run(o, cur)
      return 'done'
    } catch (err) {
      if (err instanceof Crash) throw err
      await rollback(o, cur)
      return 'rolled-back'
    }
  } catch (err) {
    if (err instanceof Crash) throw err
    return 'failed'
  } finally {
    await lock.release()
  }
}
