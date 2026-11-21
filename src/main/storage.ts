import { app } from 'electron'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { DEFAULT_BACKUP_POLICY, planBackupRetention, type BackupEntry, type BackupPolicy } from '../shared/backupPolicy'
import { writeAtomic } from './atomic'
import { createSnapshot, hourlyDue, listSnapshots, pruneSnapshots, restoreSnapshot, sealPlainCopy, sealPlainSnapshots, type SealPlainOps, type SnapshotInfo, type SnapshotKind, type SnapshotOptions } from './snapshots'
import { CUSTOM_THUMB_PREFIX } from '../shared/customThumb'
import { decryptBuffer, encryptBuffer, isEncryptedBuffer, sealJson, unsealJson, type BufferKey } from './crypto'
import { getDataKeyHandle, isEncrypted } from './security'
import type { KeyHandle } from './vault/cryptoBackend'
import { isProtectedEnvelope } from './projectFile'
import { convertMixTemplates } from './mixerSnapshotTemplateStore'
import { convertCaptureProfiles } from './captureProfileStore'
import { convertFxPresets } from './fxPresets'
import { convertTrackPresets } from './trackPresetStore'

/** App files stored as `<name>.json`, or `<name>.enc` while encryption is on. */
export type AppFile = 'settings' | 'session' | 'metacache' | 'jobs' | 'hwcache' | 'benchmark' | 'perfhistory' | 'splitrates' | 'updates' | 'browser' | 'wspresets' | 'audiodevices' | 'audiorecpreset' | 'audiosrcquality' | 'audioroundtrips' | 'midi-devices' | 'plugincache' | 'pluginpresets' | 'audioengine' | 'plugineditors' | 'pluginhosting' | 'midi-control' | 'timecode-sync' | 'picture-output' | 'audiosamplestream' | 'musicanalysis'
// 'musicanalysis' (NF-6): tempo/key/chord detections + user corrections of NON-protected items only (shared/music/musicAnalysisStore.ts).
// 'audiosamplestream' (R12b): sampler memory for disk-streamed samples ({ budgetMb }; shared/sampleStreamBudget.ts).
// 'picture-output': overlay + A/V offset prefs of this profile (shared/pictureOutputOverlays.ts; main/pictureOutputWindow.ts).
// 'timecode-sync' (ST6c): timecode sync settings of this profile (shared/timecodeSyncSettings.ts; main/timecodeSyncIpc.ts).
// 'pluginhosting' (DAW-E6b): plugin hosting mode, "Run alone" list and crash/hang history (shared/plugins/hostGroups.ts).
// 'plugineditors' (DAW-E5a): plugin editor placement per project record id (shared/plugins/editorWindows.ts; main/pluginEditors.ts).
// 'audioroundtrips' (DAW-ASIO2c §5): measured round trips of this profile, per backend + driver + buffer + rate.
// 'audioengine' (DAW-MC2): engine options of this profile ({ workers: 'auto' | 0..15 }).
// 'plugincache' (DAW-E2) is read/written by pluginScanner.ts, 'pluginpresets' (DAW-E4) by pluginPresets.ts, with the
// same .json/.enc naming; listed so encryption on/off converts them and removing app data deletes them.
const APP_FILES: AppFile[] = ['settings', 'session', 'metacache', 'jobs', 'hwcache', 'benchmark', 'perfhistory', 'splitrates', 'updates', 'browser', 'wspresets', 'audiodevices', 'audiorecpreset', 'audiosrcquality', 'audioroundtrips', 'midi-devices', 'plugincache', 'pluginpresets', 'audioengine', 'plugineditors', 'pluginhosting', 'midi-control', 'timecode-sync', 'picture-output', 'audiosamplestream', 'musicanalysis']

export const userDir = (): string => app.getPath('userData')
export const thumbsDir = (): string => path.join(userDir(), 'thumbs')
/** Cached render segments, keyed by source and settings so restarts and re-renders can reuse them. */
export const renderCacheDir = (): string => path.join(userDir(), 'render-cache')
export const proxiesDir = (): string => path.join(userDir(), 'proxies')
const plainPath = (name: AppFile): string => path.join(userDir(), `${name}.json`)
const encPath = (name: AppFile): string => path.join(userDir(), `${name}.enc`)
/** Saved Browser passwords (D5): deliberately not an AppFile, so backups, encryption sweeps and exports never touch it. */
export const PASSWORDS_FILE = 'browser-passwords.bin'
const indexPath = (): string => path.join(userDir(), 'wipe-index.bin')

export class LockedError extends Error {
  constructor() {
    super('Montage Maker is locked.')
  }
}

function requireKey(): KeyHandle {
  const key = getDataKeyHandle()
  if (!key) throw new LockedError()
  return key
}

/** Returns null when the file doesn't exist, or is encrypted and the app is locked. */
export async function readAppJson<T>(name: AppFile): Promise<T | null> {
  if (existsSync(encPath(name))) {
    const key = getDataKeyHandle()
    if (!key) return null
    return JSON.parse(decryptBuffer(key, await readFile(encPath(name))).toString('utf8')) as T
  }
  // Files edited in some Windows editors start with a byte-order mark, which JSON.parse rejects.
  if (existsSync(plainPath(name))) return JSON.parse((await readFile(plainPath(name), 'utf8')).replace(/^\uFEFF/, '')) as T
  return null
}

/** Writes beside the target and renames over it, so a crash mid-write never leaves half a file. */
export async function writeAppJson(name: AppFile, value: unknown, compact = false): Promise<void> {
  const text = compact ? JSON.stringify(value) : JSON.stringify(value, null, 2)
  if (isEncrypted()) {
    await writeAtomic(encPath(name), encryptBuffer(requireKey(), Buffer.from(text, 'utf8')))
    await rm(plainPath(name), { force: true })
  } else {
    await writeAtomic(plainPath(name), text)
    await rm(encPath(name), { force: true })
  }
}

/**
 * For content that is already sealed under another key (a protected project's autosave): wrapped
 * with the app key too when it's available, written as is while the app is locked.
 */
export async function writeSealedAppJson(name: AppFile, value: unknown): Promise<void> {
  if (!isEncrypted() || getDataKeyHandle()) return writeAppJson(name, value, true)
  await writeAtomic(plainPath(name), JSON.stringify(value))
  await rm(encPath(name), { force: true })
}

/** Writes a project file, encrypted unless encryption is off or a plain copy is requested. */
export async function writeProjectFile(file: string, value: unknown, plain: boolean): Promise<void> {
  const text = JSON.stringify(value, null, 2)
  if (isEncrypted() && !plain) await writeAtomic(file, encryptBuffer(requireKey(), Buffer.from(text, 'utf8')))
  else await writeAtomic(file, text)
}

export async function readProjectFile(file: string): Promise<unknown> {
  const buf = await readFile(file)
  if (!isEncryptedBuffer(buf)) return JSON.parse(buf.toString('utf8'))
  const key = getDataKeyHandle()
  if (!key) throw new Error('This project is encrypted. Turn on encryption and unlock to open it.')
  try {
    return JSON.parse(decryptBuffer(key, buf).toString('utf8'))
  } catch {
    throw new Error('This project was encrypted by a different Montage Maker setup and cannot be opened here.')
  }
}

/** Copies of files written by older versions, taken before they're overwritten in the new format. */
export const backupsDir = (): string => path.join(userDir(), 'backups')
const BACKUP_KEEP = 30

/**
 * Backs up raw file bytes, encrypted while encryption is on (already-encrypted files are copied
 * as is). Names carry only a timestamp and a generic label, never the project's name.
 */
async function writeBackup(buf: Buffer, label: string): Promise<string> {
  await mkdir(backupsDir(), { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const sealed = isEncryptedBuffer(buf) ? buf : isEncrypted() ? encryptBuffer(requireKey(), buf) : null
  const out = path.join(backupsDir(), `${stamp}_${label}${sealed ? '.enc' : '.json'}`)
  await writeFile(out, sealed ?? buf)
  // only the flat files are the legacy set; the rolling-backup folder is pruned by its own policy
  const names: string[] = []
  for (const n of (await readdir(backupsDir())).sort()) if ((await stat(path.join(backupsDir(), n)).catch(() => null))?.isFile()) names.push(n)
  for (const old of names.slice(0, Math.max(0, names.length - BACKUP_KEEP))) await rm(path.join(backupsDir(), old), { force: true })
  return out
}

/** Rolling project backups (PQ-2): `backups/rolling/<stamp>_<pathhash>.json|.enc`, never carrying the project's name. */
export const rollingBackupsDir = (): string => path.join(backupsDir(), 'rolling')
const ROLLING_MIN_GAP_MS = 5 * 60 * 1000

const projectKey = (file: string): string => createHash('sha256').update(path.resolve(file).toLowerCase()).digest('hex').slice(0, 12)

/** Project snapshots live beside the rolling backups: `backups/snapshots/<pathhash>/` (never carries the project name). */
export const snapshotDirFor = (file: string): string => path.join(backupsDir(), 'snapshots', projectKey(file))

/** Seal options for snapshots: an encrypted file stays as is, a plain one is wrapped while app encryption is on. */
export const snapshotSealOptions = (): SnapshotOptions => ({
  isSealed: (b) => isEncryptedBuffer(b),
  seal: (b) => (isEncrypted() ? encryptBuffer(requireKey(), b) : null)
})

/**
 * Best-effort snapshot of the committed project file (never throws, never blocks a save).
 * `hourly` kind is taken only when the last one is an hour old; automatic ones are pruned to `keep`.
 */
export async function snapshotProject(file: string, kind: SnapshotKind, keep: number, label?: string): Promise<SnapshotInfo | null> {
  try {
    const dir = snapshotDirFor(file)
    const made = await createSnapshot(file, dir, kind, { ...snapshotSealOptions(), ...(label ? { label } : {}) })
    if (made && kind !== 'manual') await pruneSnapshots(dir, keep)
    return made
  } catch {
    return null
  }
}

export const listProjectSnapshots = (file: string): Promise<SnapshotInfo[]> => listSnapshots(snapshotDirFor(file))

/** Names the current committed version (manual snapshots are never pruned). Throws when there is nothing saved yet. */
export async function createManualSnapshot(file: string, label: string): Promise<SnapshotInfo> {
  const made = await createSnapshot(file, snapshotDirFor(file), 'manual', { ...snapshotSealOptions(), label })
  if (!made) throw new Error('Save the project first, then name this version.')
  return made
}

/** Copy-forward restore inside this project's own snapshot folder only; a foreign or unknown id is refused. */
export async function restoreProjectSnapshot(file: string, id: string): Promise<SnapshotInfo> {
  const { restored } = await restoreSnapshot(file, snapshotDirFor(file), id, snapshotSealOptions())
  return restored
}

/** Saves take a 'save' snapshot, and an 'hourly' one when due (so a long session keeps older versions). */
export async function snapshotOnSave(file: string, keep: number): Promise<void> {
  if (await hourlyDue(snapshotDirFor(file)).catch(() => false)) await snapshotProject(file, 'hourly', keep)
  await snapshotProject(file, 'save', keep)
}

/**
 * Copies the project file's current bytes (before they are overwritten) into the rolling set, then
 * prunes that project's set with planBackupRetention. Skipped when the newest copy is under 5 minutes old,
 * so frequent autosaves do not rotate real history out. Encrypted while encryption is on; protected
 * project files are copied as is (already sealed). Best effort: never blocks a save.
 */
export async function rollingBackupProject(file: string, now = Date.now(), policy: BackupPolicy = DEFAULT_BACKUP_POLICY): Promise<string | null> {
  try {
    const buf = await readFile(file).catch(() => null)
    if (!buf) return null
    const dir = rollingBackupsDir()
    await mkdir(dir, { recursive: true })
    const key = projectKey(file)
    const list = async (): Promise<BackupEntry[]> => {
      const out: BackupEntry[] = []
      for (const n of await readdir(dir)) {
        if (!n.includes(`_${key}.`)) continue
        const s = await stat(path.join(dir, n)).catch(() => null)
        if (s?.isFile()) out.push({ name: n, time: s.mtimeMs, bytes: s.size })
      }
      return out
    }
    const before = await list()
    if (before.some((e) => now - e.time < ROLLING_MIN_GAP_MS)) return null
    const sealed = isEncryptedBuffer(buf) ? buf : isEncrypted() ? encryptBuffer(requireKey(), buf) : null
    const out = path.join(dir, `${new Date(now).toISOString().replace(/[:.]/g, '-')}_${key}${sealed ? '.enc' : '.json'}`)
    await writeFile(out, sealed ?? buf)
    for (const e of planBackupRetention(await list(), now, policy).remove) await rm(path.join(dir, e.name), { force: true })
    return out
  } catch {
    return null
  }
}

/**
 * When a project gets its own password, earlier PLAIN rolling copies of it are rewritten in place as
 * sealed copies (`seal` returns the protected envelope; a value that is already sealed comes back as null).
 * Copies are kept, never deleted; a copy that cannot be sealed makes the call throw so protecting fails
 * loudly instead of leaving readable history behind. App-key (.enc) copies are left as they are.
 */
export async function sealPlainRollingBackups(file: string, seal: (value: unknown) => unknown | null): Promise<number> {
  const dir = rollingBackupsDir()
  const key = projectKey(file)
  let sealed = 0, failed = 0
  for (const n of await readdir(dir).catch(() => [] as string[])) {
    if (!n.includes(`_${key}.`) || !n.endsWith('.json')) continue
    const full = path.join(dir, n)
    // One unreadable/corrupt copy must not leave the remaining plain copies readable: keep it untouched, seal the rest, report at the end.
    try {
      const buf = await readFile(full)
      if (isEncryptedBuffer(buf)) continue
      const next = seal(JSON.parse(buf.toString('utf8')))
      if (next === null) continue
      await writeAtomic(full, JSON.stringify(next, null, 2))
      sealed++
    } catch { failed++ }
  }
  if (failed > 0) throw new Error(`${failed} earlier backup cop${failed === 1 ? 'y' : 'ies'} could not be sealed and ${failed === 1 ? 'was' : 'were'} kept unchanged (corrupt or unreadable); ${sealed} sealed.`)
  return sealed
}

export interface RollingBackupInfo { name: string; time: number; bytes: number; sealed: boolean }

/** Lists the rolling backups of one project, newest first (name is an opaque file name, no project name). */
export async function listRollingBackups(file: string): Promise<RollingBackupInfo[]> {
  const dir = rollingBackupsDir()
  const key = projectKey(file)
  const out: RollingBackupInfo[] = []
  for (const n of await readdir(dir).catch(() => [] as string[])) {
    if (!n.includes(`_${key}.`)) continue
    const s = await stat(path.join(dir, n)).catch(() => null)
    if (s?.isFile()) out.push({ name: n, time: s.mtimeMs, bytes: s.size, sealed: n.endsWith('.enc') })
  }
  return out.sort((a, b) => b.time - a.time)
}

/**
 * Restores a rolling backup as a NEW file beside the project; never overwrites anything. The bytes are
 * copied verbatim, so a sealed backup stays sealed (no plaintext is ever written). Returns the new path.
 */
export async function restoreRollingBackupCopy(file: string, backupName: string): Promise<string> {
  if (backupName !== path.basename(backupName) || !(await listRollingBackups(file)).some((b) => b.name === backupName)) {
    throw new Error('That backup does not belong to this project.')
  }
  const buf = await readFile(path.join(rollingBackupsDir(), backupName))
  const ext = path.extname(file)
  const base = file.slice(0, file.length - ext.length)
  for (let i = 1; i < 1000; i++) {
    const target = `${base} (restored${i > 1 ? ` ${i}` : ''})${ext}`
    try {
      await writeFile(target, buf, { flag: 'wx' })
      return target
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
    }
  }
  throw new Error('Too many restored copies already exist.')
}

export async function backupProjectFile(file: string): Promise<string | null> {
  const buf = await readFile(file).catch(() => null)
  return buf ? writeBackup(buf, 'project') : null
}

export async function backupAppFile(name: AppFile): Promise<string | null> {
  const file = existsSync(encPath(name)) ? encPath(name) : plainPath(name)
  const buf = await readFile(file).catch(() => null)
  return buf ? writeBackup(buf, name) : null
}

/** Thumbnail cache paths: `<hash>.jpg`, or `<hash>.jpg.enc` while encryption is on. */
/** Encrypts a freshly generated thumbnail in place when encryption is on. */
export async function sealThumbnail(jpg: string): Promise<string> {
  if (!isEncrypted()) return jpg
  const out = `${jpg}.enc`
  await writeFile(out, encryptBuffer(requireKey(), await readFile(jpg)))
  await rm(jpg, { force: true })
  return out
}

export function cachedThumbnail(finalJpg: string): string | null {
  if (isEncrypted()) return existsSync(`${finalJpg}.enc`) ? `${finalJpg}.enc` : null
  return existsSync(finalJpg) ? finalJpg : null
}

export async function readThumbnail(file: string): Promise<Buffer> {
  const buf = await readFile(file)
  return file.endsWith('.enc') ? decryptBuffer(requireKey(), buf) : buf
}

export const isThumbnailPath = (file: string): boolean =>
  path.resolve(path.dirname(file)).toLowerCase() === path.resolve(thumbsDir()).toLowerCase()

async function convertBackups(key: BufferKey, encrypt: boolean): Promise<void> {
  for (const f of await readdir(backupsDir()).catch(() => [] as string[])) {
    const full = path.join(backupsDir(), f)
    if (encrypt && f.endsWith('.json')) {
      await writeFile(`${full.slice(0, -5)}.enc`, encryptBuffer(key, await readFile(full)))
      await rm(full, { force: true })
    } else if (!encrypt && f.endsWith('.enc')) {
      const plain = await readFile(full).then((b) => decryptBuffer(key, b)).catch(() => null)
      if (!plain) continue
      await writeFile(`${full.slice(0, -4)}.json`, plain)
      await rm(full, { force: true })
    }
  }
}

async function convertProjects(key: BufferKey, encrypt: boolean): Promise<void> {
  for (const file of (await readWipeIndex()).projects) {
    const buf = await readFile(file).catch(() => null)
    if (!buf) continue
    const enc = isEncryptedBuffer(buf)
    if (encrypt && !enc) {
      let project: unknown
      try { project = JSON.parse(buf.toString('utf8')) } catch { continue }
      // An independently protected or unreadable project is deferred; its own password must stay sufficient to open it.
      if (isProtectedEnvelope(project)) continue
      await writeAtomic(file, encryptBuffer(key, buf))
    }
    if (!encrypt && enc) await writeFile(file, decryptBuffer(key, buf)).catch(() => {})
  }
}

export async function encryptAll(key: BufferKey): Promise<void> {
  for (const name of APP_FILES) {
    if (!existsSync(plainPath(name))) continue
    await writeFile(encPath(name), encryptBuffer(key, await readFile(plainPath(name))))
    await rm(plainPath(name), { force: true })
  }
  // User stores with their own format rules (not AppFiles, so removing app data keeps them); unreadable ones stay as they are.
  await convertMixTemplates(userDir(), key, true).catch(() => undefined)
  await convertTrackPresets(userDir(), key, true).catch(() => undefined)
  await convertFxPresets(userDir(), key, true).catch(() => undefined)
  await convertCaptureProfiles(userDir(), key, true).catch(() => undefined)
  await mkdir(thumbsDir(), { recursive: true })
  for (const f of await readdir(thumbsDir())) {
    if (!f.endsWith('.jpg')) continue
    const full = path.join(thumbsDir(), f)
    await writeFile(`${full}.enc`, encryptBuffer(key, await readFile(full)))
    await rm(full, { force: true })
  }
  // Cached render segments and preview proxies are plain video; with encryption on they only last a session.
  await rm(renderCacheDir(), { recursive: true, force: true })
  await rm(proxiesDir(), { recursive: true, force: true })
  await convertBackups(key, true)
  await sealPlainHistory(key)
  await convertProjects(key, true)
}

/** Already sealed: app-key bytes, or a project protected by its own password (that password must stay sufficient). */
function isSealedHistoryCopy(buf: Buffer): boolean {
  if (isEncryptedBuffer(buf)) return true
  try {
    return isProtectedEnvelope(JSON.parse(buf.toString('utf8').replace(/^﻿/, '')))
  } catch {
    return false
  }
}

/**
 * FIX-REVIEW-1.6.9 cp2: plain project snapshots (`backups/snapshots/**`) and rolling copies (`backups/rolling/`)
 * written before encryption was turned on are sealed with copy-over-delete (a plain copy is removed only after its
 * sealed copy is verified to open to the same bytes). A copy that cannot be sealed is kept as it is.
 */
export async function sealPlainHistory(key: BufferKey): Promise<{ sealed: number; failed: number }> {
  const ops: SealPlainOps = {
    seal: (b) => encryptBuffer(key, b),
    open: (b) => decryptBuffer(key, b),
    isSealed: isSealedHistoryCopy
  }
  const snaps = await sealPlainSnapshots(path.join(backupsDir(), 'snapshots'), ops)
  let sealed = snaps.sealed, failed = snaps.failed
  for (const n of await readdir(rollingBackupsDir()).catch(() => [] as string[])) {
    if (!n.endsWith('.json')) continue
    const r = await sealPlainCopy(path.join(rollingBackupsDir(), n), ops)
    if (r === 'sealed') sealed++
    else if (r === 'failed') failed++
  }
  return { sealed, failed }
}

export async function decryptAll(key: BufferKey): Promise<void> {
  for (const name of APP_FILES) {
    if (!existsSync(encPath(name))) continue
    await writeFile(plainPath(name), decryptBuffer(key, await readFile(encPath(name))))
    await rm(encPath(name), { force: true })
  }
  await convertMixTemplates(userDir(), key, false).catch(() => undefined)
  await convertTrackPresets(userDir(), key, false).catch(() => undefined)
  await convertFxPresets(userDir(), key, false).catch(() => undefined)
  await convertCaptureProfiles(userDir(), key, false).catch(() => undefined)
  await mkdir(thumbsDir(), { recursive: true })
  for (const f of await readdir(thumbsDir())) {
    if (!f.endsWith('.jpg.enc')) continue
    const full = path.join(thumbsDir(), f)
    await writeFile(full.slice(0, -4), decryptBuffer(key, await readFile(full)))
    await rm(full, { force: true })
  }
  await convertBackups(key, false)
  await convertProjects(key, false)
}

/**
 * Paths the wipe needs while the app is locked (so it can't use the data key).
 * Sealed with the Windows account rather than the data key.
 */
export interface WipeIndex {
  projects: string[]
  outputs: string[]
  media: string[]
  outputDir: string | null
}

const emptyIndex = (): WipeIndex => ({ projects: [], outputs: [], media: [], outputDir: null })

export async function readWipeIndex(): Promise<WipeIndex> {
  try {
    return { ...emptyIndex(), ...unsealJson<WipeIndex>(await readFile(indexPath())) }
  } catch {
    return emptyIndex()
  }
}

let indexQueue: Promise<void> = Promise.resolve()

/** Merges paths into the index; `media` replaces the library's media list. */
export function updateWipeIndex(patch: Partial<WipeIndex> & { addProjects?: string[]; addOutputs?: string[] }): Promise<void> {
  indexQueue = indexQueue.then(async () => {
    const index = await readWipeIndex()
    const uniq = (list: string[]): string[] => [...new Set(list)]
    const next: WipeIndex = {
      projects: uniq([...index.projects, ...(patch.addProjects ?? [])]),
      outputs: uniq([...index.outputs, ...(patch.addOutputs ?? [])]),
      media: patch.media ? uniq([...patch.media, ...index.media]) : index.media,
      outputDir: patch.outputDir ?? index.outputDir
    }
    await writeFile(indexPath(), sealJson(next))
  })
  return indexQueue.catch(() => {})
}

export async function dirUsage(dir: string): Promise<{ bytes: number; files: number }> {
  let bytes = 0
  let files = 0
  const walk = async (d: string): Promise<void> => {
    for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(d, e.name)
      if (e.isDirectory()) await walk(full)
      else {
        const st = await stat(full).catch(() => null)
        if (st) {
          bytes += st.size
          files++
        }
      }
    }
  }
  await walk(dir)
  return { bytes, files }
}

/** Clears the automatic thumbnails; pictures the user chose (custom-*) stay. */
export async function clearThumbnails(): Promise<void> {
  const names = await readdir(thumbsDir()).catch(() => [] as string[])
  for (const n of names) if (!n.startsWith(CUSTOM_THUMB_PREFIX)) await rm(path.join(thumbsDir(), n), { recursive: true, force: true }).catch(() => {})
}

export async function clearBackups(): Promise<void> {
  await rm(backupsDir(), { recursive: true, force: true }).catch(() => {})
}

export async function removeAppData(): Promise<void> {
  for (const name of APP_FILES) {
    await rm(plainPath(name), { force: true })
    await rm(encPath(name), { force: true })
  }
  await rm(thumbsDir(), { recursive: true, force: true })
  await rm(backupsDir(), { recursive: true, force: true })
  await rm(renderCacheDir(), { recursive: true, force: true })
  await rm(proxiesDir(), { recursive: true, force: true })
  await rm(indexPath(), { force: true })
  await rm(path.join(userDir(), PASSWORDS_FILE), { force: true })
}
