import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, stat, statfs, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WORK_FOLDER } from './channel'
import { isRunWorkFolder } from './privateRender'
import { workFolderName } from './profileContext'
import { OUTPUT_MARKER } from './scan'

/** All temporary work lives here so scans can skip it and leftovers can be cleaned up. Per role: a profile process gets its own folder. */
export const workRoot = (): string => path.join(os.tmpdir(), workFolderName(WORK_FOLDER))

/** File inside a run work folder naming the process that made it (so another instance's start-up clean keeps it). */
export const OWNER_FILE = '.owner'

export async function makeWorkDir(prefix: string): Promise<string> {
  await mkdir(workRoot(), { recursive: true })
  const dir = await mkdtemp(path.join(workRoot(), `${prefix}-`))
  await writeFile(path.join(dir, OWNER_FILE), JSON.stringify({ pid: process.pid, at: Date.now() })).catch(() => {})
  return dir
}

/** True when a process with this id exists (EPERM means it exists but is not ours). */
export function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** Owner pid recorded in a run work folder, or null when unknown (older folder, unreadable file). */
async function workOwner(dir: string): Promise<number | null> {
  try {
    const pid = (JSON.parse(await readFile(path.join(dir, OWNER_FILE), 'utf8')) as { pid?: unknown }).pid
    return typeof pid === 'number' ? pid : null
  } catch {
    return null
  }
}

/**
 * Removes work folders older than a day (left behind by crashes), and right away any text images a
 * crashed export left (they show the project's text, so they only exist while a job runs) and any
 * export, sample or split subtitle work folder (panel streams, sound or subtitle text made from the
 * sources; never reused by a later run, and nothing runs yet at start-up).
 */
export async function cleanStaleWork(): Promise<void> {
  const entries = await readdir(workRoot(), { withFileTypes: true }).catch(() => [])
  const cutoff = Date.now() - 24 * 3600_000
  for (const e of entries) {
    const full = path.join(workRoot(), e.name)
    if (e.isDirectory() && isRunWorkFolder(e.name)) {
      // Another live instance (same channel/profile temp root) may be running a job in it: keep it.
      // Our own pid at start-up means a reused id from a crash, so it is removed. Unknown owner: keep until 24 h old.
      const owner = await workOwner(full)
      const { mtimeMs } = await stat(full).catch(() => ({ mtimeMs: Date.now() }))
      const old = mtimeMs < cutoff
      const live = owner !== null && owner !== process.pid && pidAlive(owner)
      if ((live || owner === null) && !old) continue
      await rm(full, { recursive: true, force: true }).catch(() => {})
      continue
    }
    if (e.isDirectory()) await rm(path.join(full, 'text'), { recursive: true, force: true }).catch(() => {})
    const { mtimeMs } = await stat(full).catch(() => ({ mtimeMs: Date.now() }))
    if (mtimeMs < cutoff) await rm(full, { recursive: true, force: true }).catch(() => {})
  }
}

/**
 * Test only: `MONTAGE_TEST_DISK` names a JSON file like {"C:": 2e9, "D:": "unavailable"} that
 * overrides free space per drive (re-read on every check). Honoured only with a throwaway data folder.
 */
export function testFree(name: string): number | null | undefined {
  const file = process.env['MONTAGE_USER_DATA'] ? process.env['MONTAGE_TEST_DISK'] : undefined
  if (!file || !existsSync(file)) return undefined
  try {
    const v = (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>)[name.toUpperCase()]
    if (v === 'unavailable') return null
    return typeof v === 'number' ? v : undefined
  } catch {
    return undefined
  }
}

/** Free bytes on the drive holding `dir` (or its nearest existing parent). */
export async function freeBytes(dir: string): Promise<number> {
  let p = path.resolve(dir)
  while (!existsSync(p) && path.dirname(p) !== p) p = path.dirname(p)
  const override = testFree(path.parse(p).root.replace(/[\\/]+$/, ''))
  if (override !== undefined) return override ?? Number.POSITIVE_INFINITY
  const s = await statfs(p).catch(() => null)
  return s ? s.bavail * s.bsize : Number.POSITIVE_INFINITY
}

const sameDrive = (a: string, b: string): boolean =>
  path.parse(path.resolve(a)).root.toLowerCase() === path.parse(path.resolve(b)).root.toLowerCase()

/** Checks that each location has room for its estimated bytes (with a safety margin). */
export async function checkSpace(needs: { dir: string; bytes: number }[]): Promise<string | null> {
  const merged: { dir: string; bytes: number }[] = []
  for (const n of needs) {
    const same = merged.find((m) => sameDrive(m.dir, n.dir))
    if (same) same.bytes += n.bytes
    else merged.push({ ...n })
  }
  for (const m of merged) {
    const want = m.bytes * 1.5
    const free = await freeBytes(m.dir)
    if (free < want) {
      const gb = (n: number): string => `${(n / 1e9).toFixed(1)} GB`
      return `Not enough disk space on ${path.parse(path.resolve(m.dir)).root} (about ${gb(want)} needed, ${gb(free)} free).`
    }
  }
  return null
}

/** Marks a folder as app output so future library scans skip it. */
export async function markOutputDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true })
  const marker = path.join(dir, OUTPUT_MARKER)
  if (!existsSync(marker)) {
    await writeFile(marker, 'Folder created by Montage Maker. Library scans skip folders containing this file.\r\n').catch(() => {})
  }
}
