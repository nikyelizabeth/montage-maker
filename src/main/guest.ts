// Guest sessions (plan "Accounts and guest"): a temporary profile process with its own empty data folder under
// `<registry root>\guest\<id>`. The guest is never in the registry (so it is not a profile for the limit, not listed, not
// shared with). Its folder is overwritten and removed when the session ends: at sign-out and quit by a small helper
// process that waits for the guest process to exit, and at any later start for folders a crash left behind.
// No Electron imports: testable on its own.
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { helperSpawn } from './helperSpawn'
import { mkdir, open, readdir, rm, writeFile, lstat } from 'node:fs/promises'
import path from 'node:path'
import { isFolderId } from './profileContext'

export const GUEST_DIR = 'guest'
export const GUEST_MARKER = '.mm-guest'
/** Files are overwritten in chunks of this size; the cost is one extra write of the folder's contents. */
const CHUNK = 1024 * 1024

export const guestRoot = (registryRoot: string): string => path.join(registryRoot, GUEST_DIR)
export const guestFolder = (registryRoot: string, id: string): string => path.join(guestRoot(registryRoot), id)

/** A new empty guest folder, named by a fresh random id. The profile.json names it "Guest" and opens without the Home page. */
export async function createGuestFolder(registryRoot: string): Promise<{ id: string; folder: string }> {
  const id = randomBytes(8).toString('hex')
  const folder = guestFolder(registryRoot, id)
  await mkdir(folder, { recursive: true })
  await writeFile(path.join(folder, GUEST_MARKER), id)
  await writeFile(path.join(folder, 'profile.json'), JSON.stringify({ version: 1, profile: { displayName: 'Guest', autoOpen: true } }))
  return { id, folder }
}

/** Overwrites every regular file with random bytes (best effort: NTFS and SSDs may keep old blocks), then removes the folder. */
export async function wipeFolder(dir: string): Promise<void> {
  const walk = async (d: string): Promise<void> => {
    for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) await walk(p)
      else if (e.isFile()) await scrub(p)
    }
  }
  await walk(dir)
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}

async function scrub(file: string): Promise<void> {
  let fh
  try {
    if (!(await lstat(file)).isFile()) return
    fh = await open(file, 'r+')
    const size = (await fh.stat()).size
    for (let off = 0; off < size; off += CHUNK) {
      const n = Math.min(CHUNK, size - off)
      await fh.write(randomBytes(n), 0, n, off)
    }
    await fh.sync()
  } catch {
    // locked or already gone: the removal that follows decides
  } finally {
    await fh?.close().catch(() => {})
  }
}

/** Removes guest folders left by a crash or an unclean exit: every `guest\<id>` whose process is gone. Returns the ids wiped. */
export async function sweepGuests(registryRoot: string, isLive: (id: string) => Promise<boolean>): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(guestRoot(registryRoot), { withFileTypes: true }).catch(() => [])) {
    if (!e.isDirectory() || !isFolderId(e.name)) continue
    if (await isLive(e.name)) continue
    await wipeFolder(path.join(guestRoot(registryRoot), e.name)).catch(() => {})
    out.push(e.name)
  }
  return out
}

/**
 * Plain JavaScript run by a copy of this app in Node mode (ELECTRON_RUN_AS_NODE): waits for the guest process to end, then
 * overwrites and removes the listed folders. Folders are refused unless their name ends with the guest id, and
 * the id must be 16 hex characters. Inputs come by environment (MM_GUEST_PID, MM_GUEST_ID, MM_GUEST_DIRS as JSON).
 */
export const WIPE_HELPER_SCRIPT = `
const fs = require('fs'), path = require('path'), crypto = require('crypto')
const pid = Number(process.env.MM_GUEST_PID), id = String(process.env.MM_GUEST_ID || '')
let dirs = []
try { dirs = JSON.parse(process.env.MM_GUEST_DIRS || '[]') } catch (e) { process.exit(1) }
if (!/^[0-9a-f]{16}$/.test(id) || !Array.isArray(dirs)) process.exit(1)
dirs = dirs.filter((d) => typeof d === 'string' && path.isAbsolute(d) && path.basename(d).toLowerCase().endsWith(id))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const alive = () => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
const scrub = (f) => {
  try {
    if (!fs.lstatSync(f).isFile()) return
    const fd = fs.openSync(f, 'r+'), size = fs.fstatSync(fd).size
    for (let off = 0; off < size; off += 1048576) { const n = Math.min(1048576, size - off); fs.writeSync(fd, crypto.randomBytes(n), 0, n, off) }
    fs.fsyncSync(fd); fs.closeSync(fd)
  } catch (e) {}
}
const walk = (d) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }) } catch (e) {} for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile()) scrub(p) } }
;(async () => {
  for (let i = 0; i < 200 && alive(); i++) await sleep(300)
  for (const d of dirs) {
    for (let i = 0; i < 20; i++) {
      walk(d)
      try { fs.rmSync(d, { recursive: true, force: true }) } catch (e) {}
      if (!fs.existsSync(d)) break
      await sleep(500)
    }
  }
  // Electron keeps a helper process alive after its work (no event-loop exit like plain Node); exit explicitly so no idle process lingers.
  process.exit(0)
})()
`

/** Starts the helper (detached, no window). `dirs` are this guest's data folder and its temporary work folder. */
export function spawnGuestWipe(execPath: string, id: string, pid: number, dirs: string[]): void {
  spawn(execPath, helperSpawn('wipe', WIPE_HELPER_SCRIPT, []).args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: { ...process.env, MM_GUEST_PID: String(pid), MM_GUEST_ID: id, MM_GUEST_DIRS: JSON.stringify(dirs) }
  }).unref()
}
