/**
 * Maintenance centre main helpers: read last maint:check report, plan/apply own-temp prune.
 * IPC channels in MAINT_IPC; register via registerMaintIpc from main/index.
 * Never deletes outside the allowlisted temp names; never runs without authorizeRepair confirm.
 * Locked sessions refuse; decoy sessions get a neutral health snapshot (never real sizes) and repairs refuse.
 */

import { existsSync, readFileSync, promises as fs } from 'node:fs'
import path from 'node:path'
import {
  authorizeRepair,
  isOwnTempName,
  parseMaintReportMarkdown,
  planTempPrune,
  type MaintHealthSnapshot,
  type MaintRepairId,
  type MaintReportSummary,
  type MaintTempEntry,
  buildMaintHealthSnapshot
} from '../shared/maint'
import type { StorageInfo, StorageKind } from '../shared/types'
import { DECOY_REPLIES } from './decoy'

const MAINT_FILE_RE = /^MAINT-(\d{4}-\d{2}-\d{2})\.md$/i

/** Same wording as other locked IPC refusals. */
export const MAINT_LOCKED_ERROR = 'Unlock the app first.'

/** Repair/open refused while locked or in a decoy/hidden session. */
export const MAINT_SESSION_REFUSED_ERROR = 'Maintenance is not available.'

/**
 * Proxies/thumbnails/waveforms still writing — clear would race the writers.
 * Same idea as the render-cache guard while an export is active.
 */
export const MAINT_DERIVED_CACHE_BUSY_ERROR =
  'Preview caches are still being built. Wait for proxies, thumbnails and waveforms to finish, then try again.'

/** Empty health for decoy/hidden sessions — no report, sizes, or temp plan. */
export function neutralMaintHealthSnapshot(): MaintHealthSnapshot {
  return buildMaintHealthSnapshot({
    report: null,
    reportsHint: '',
    previousRun: null,
    storage: {
      renderCache: { bytes: 0, files: 0 },
      proxies: { bytes: 0, files: 0 },
      thumbnails: { bytes: 0, files: 0 },
      backups: { bytes: 0, files: 0 },
      work: { bytes: 0, files: 0 }
    },
    tempPrunePlan: { prune: [], kept: [] }
  })
}

export interface MaintHealthDeps {
  /** Directory that holds MAINT-*.md (typically planning/reports in a checkout). */
  reportsDir: string
  /** System temp root (os.tmpdir()). */
  tempRoot: string
  /** Optional storage usage already gathered by storage:info. */
  storageInfo?: () => Promise<StorageInfo | null>
  /** Previous unclean run from diagnostics. */
  previousRun?: () => { endedUncleanly: true; startedAt: string } | null
  /** Clear a storage kind; used for cache repair actions. */
  clearStorage?: (kind: StorageKind) => Promise<{ ok: boolean; error?: string }>
  /** True while a proxy, thumbnail or waveform job is queued/running. */
  derivedCacheBusy?: () => boolean
  /** Remove one relative temp path under tempRoot (tests inject a fake). */
  removeTempEntry?: (relName: string) => Promise<void>
  /** List temp entries for prune planning (tests inject). */
  listTempEntries?: () => Promise<MaintTempEntry[]>
  now?: () => number
  /** App lock gate (same as other IPC). */
  isLocked?: () => boolean
  /** Decoy/hidden session gate (same as other IPC). */
  inDecoy?: () => boolean
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

/** Newest MAINT-YYYY-MM-DD.md by date in the name, then mtime. */
export async function findLatestMaintReportFile(reportsDir: string): Promise<string | null> {
  if (!(await pathExists(reportsDir))) return null
  const names = await fs.readdir(reportsDir)
  const scored: { file: string; date: string; mtime: number }[] = []
  for (const name of names) {
    const m = name.match(MAINT_FILE_RE)
    if (!m) continue
    const file = path.join(reportsDir, name)
    try {
      const st = await fs.stat(file)
      if (!st.isFile()) continue
      scored.push({ file, date: m[1], mtime: st.mtimeMs })
    } catch {
      /* skip unreadable */
    }
  }
  if (!scored.length) return null
  scored.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.mtime - a.mtime))
  return scored[0].file
}

export async function readMaintReportSummary(reportsDir: string): Promise<MaintReportSummary | null> {
  const file = await findLatestMaintReportFile(reportsDir)
  if (!file) return null
  const md = await fs.readFile(file, 'utf8')
  return parseMaintReportMarkdown(md, file)
}

/** Directory mtime only — avoid deep walks of %TEMP% (health IPC must stay snappy). */
async function folderMtimeMs(root: string): Promise<number> {
  try {
    return (await fs.stat(root)).mtimeMs
  } catch {
    return 0
  }
}

async function defaultListTempEntries(tempRoot: string): Promise<MaintTempEntry[]> {
  const out: MaintTempEntry[] = []
  if (!(await pathExists(tempRoot))) return out
  let top: import('node:fs').Dirent[]
  try {
    top = await fs.readdir(tempRoot, { withFileTypes: true })
  } catch {
    return out
  }
  for (const ent of top) {
    if (!ent.isDirectory()) continue
    const name = ent.name
    if (name === 'mm-h1') {
      // Only children of mm-h1 are pruneable (never the root).
      const childDir = path.join(tempRoot, 'mm-h1')
      let children: string[] = []
      try {
        children = await fs.readdir(childDir)
      } catch {
        continue
      }
      for (const child of children) {
        const rel = `mm-h1/${child}`
        if (!isOwnTempName(rel)) continue
        const full = path.join(childDir, child)
        out.push({ name: rel, isDir: true, newestMs: await folderMtimeMs(full) })
      }
      continue
    }
    if (!isOwnTempName(name)) continue
    const full = path.join(tempRoot, name)
    out.push({ name, isDir: true, newestMs: await folderMtimeMs(full) })
  }
  return out
}

function ownerAlive(folder: string): boolean {
  try {
    const pidPath = path.join(folder, 'owner.pid')
    if (!existsSync(pidPath)) return false
    const raw = readFileSync(pidPath, 'utf8').trim()
    const pid = Number(raw)
    if (!Number.isFinite(pid) || pid <= 0) return false
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  } catch {
    return false
  }
}

export async function gatherMaintHealth(deps: MaintHealthDeps): Promise<MaintHealthSnapshot> {
  // Decoy first: never surface real sizes/report paths even if somehow invoked while locked.
  if (deps.inDecoy?.()) return neutralMaintHealthSnapshot()
  if (deps.isLocked?.()) throw new Error(MAINT_LOCKED_ERROR)
  const report = await readMaintReportSummary(deps.reportsDir)
  const storage = deps.storageInfo ? await deps.storageInfo() : null
  const previousRun = deps.previousRun ? deps.previousRun() : null
  const list = deps.listTempEntries
    ? await deps.listTempEntries()
    : await defaultListTempEntries(deps.tempRoot)
  const now = deps.now ? deps.now() : Date.now()
  const tempPrunePlan = planTempPrune(list, {
    now,
    isLive: (name) => ownerAlive(path.join(deps.tempRoot, ...name.split('/')))
  })
  return buildMaintHealthSnapshot({
    report,
    reportsHint: path.join(deps.reportsDir, 'MAINT-<date>.md'),
    previousRun,
    storage: storage
      ? {
          renderCache: storage.usage.renderCache,
          proxies: storage.usage.proxies,
          thumbnails: storage.usage.thumbnails,
          backups: storage.usage.backups,
          work: storage.usage.work
        }
      : null,
    tempPrunePlan
  })
}

export interface MaintRepairResult {
  ok: boolean
  error?: string
  pruned?: string[]
}

/**
 * Run a repair only after authorizeRepair(id, confirmed) succeeds.
 * Cache clears never include backups (not in the catalogue). Temp prune only allowlisted names.
 */
export async function executeMaintRepair(
  deps: MaintHealthDeps,
  id: MaintRepairId | string,
  confirmed: boolean
): Promise<MaintRepairResult> {
  if (deps.inDecoy?.() || deps.isLocked?.()) {
    return { ok: false, error: MAINT_SESSION_REFUSED_ERROR }
  }
  const gate = authorizeRepair(id, confirmed)
  if (!gate.ok) return { ok: false, error: gate.error }
  const { action } = gate

  if (action.storageKind) {
    if (!deps.clearStorage) return { ok: false, error: 'Storage clear is not available.' }
    // Refuse backups even if a caller invents an id — catalogue has no backups action.
    if (action.storageKind === 'backups') {
      return { ok: false, error: 'Project backups are not cleared from the Maintenance centre.' }
    }
    // Same pattern as render-cache + renderActive(): do not clear while writers still use the files.
    if (
      (action.storageKind === 'proxies' || action.storageKind === 'thumbnails') &&
      deps.derivedCacheBusy?.()
    ) {
      return { ok: false, error: MAINT_DERIVED_CACHE_BUSY_ERROR }
    }
    return deps.clearStorage(action.storageKind)
  }

  if (action.id === 'prune-own-temp') {
    const list = deps.listTempEntries
      ? await deps.listTempEntries()
      : await defaultListTempEntries(deps.tempRoot)
    const now = deps.now ? deps.now() : Date.now()
    const { prune } = planTempPrune(list, {
      now,
      isLive: (name) => ownerAlive(path.join(deps.tempRoot, ...name.split('/')))
    })
    const remove =
      deps.removeTempEntry ??
      (async (rel: string): Promise<void> => {
        await removeOwnTempEntry(deps.tempRoot, rel)
      })
    const pruned: string[] = []
    for (const name of prune) {
      if (!isOwnTempName(name)) continue
      await remove(name)
      pruned.push(name)
    }
    return { ok: true, pruned }
  }

  return { ok: false, error: 'Unhandled repair action.' }
}

/**
 * Delete one allowlisted relative temp path under tempRoot.
 * Resolve + contain under root; refuse symlinks/junctions (lstat) so deletes cannot escape.
 */
export async function removeOwnTempEntry(tempRoot: string, rel: string): Promise<void> {
  if (!isOwnTempName(rel)) throw new Error('Refused: name is not an allowlisted temp folder.')
  const full = path.join(tempRoot, ...rel.split('/'))
  const resolved = path.resolve(full)
  const root = path.resolve(tempRoot)
  // Strictly inside: the root itself is never a deletable entry (a recursive rm of the temp root would take everything).
  if (!resolved.startsWith(root + path.sep) || resolved.length <= root.length + 1) {
    throw new Error('Refused: path escapes temp root.')
  }
  let st: import('node:fs').Stats
  try {
    st = await fs.lstat(resolved)
  } catch {
    return
  }
  if (st.isSymbolicLink()) throw new Error('Refused: symlink temp path.')
  await fs.rm(resolved, { recursive: true, force: true })
}

const MAINT_REPORT_NAME = /^MAINT-\d{4}-\d{2}-\d{2}\.md$/i

/**
 * Open only a MAINT-*.md file that already lives under reportsDir (resolve + contain + lstat, no symlink).
 */
export async function resolveMaintReportToOpen(
  reportsDir: string,
  filePath: unknown
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  if (typeof filePath !== 'string' || filePath.length < 8 || filePath.length > 4096) {
    return { ok: false, error: 'Invalid report path.' }
  }
  const root = path.resolve(reportsDir)
  const resolved = path.resolve(filePath)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return { ok: false, error: 'Report path is outside the reports folder.' }
  }
  if (!MAINT_REPORT_NAME.test(path.basename(resolved))) {
    return { ok: false, error: 'Not a maintenance report file.' }
  }
  try {
    const st = await fs.lstat(resolved)
    if (st.isSymbolicLink()) return { ok: false, error: 'Refused: symlink report path.' }
    if (!st.isFile()) return { ok: false, error: 'Report is not a file.' }
  } catch {
    return { ok: false, error: 'Report not found.' }
  }
  return { ok: true, path: resolved }
}

/** IPC channel names. */
export const MAINT_IPC = {
  health: 'maint:health',
  repair: 'maint:repair',
  openReport: 'maint:openReport'
} as const

export type MaintIpcHandle = (
  channel: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fn: (e: unknown, ...args: any[]) => unknown,
  allowWhenLocked?: boolean
) => void

export interface MaintIpcDeps extends MaintHealthDeps {
  /** Open a validated local path in the OS file viewer (shell.openPath). */
  openPath: (file: string) => Promise<string>
}

/** Register maint:* handlers. Call from registerIpc only. Also installs decoy neutral replies. */
export function registerMaintIpc(handle: MaintIpcHandle, deps: MaintIpcDeps): void {
  // Decoy allowlist: ipcGuard default-deny otherwise; replies never expose real sizes or paths.
  DECOY_REPLIES[MAINT_IPC.health] = () => neutralMaintHealthSnapshot()
  DECOY_REPLIES[MAINT_IPC.repair] = () => ({ ok: false, error: MAINT_SESSION_REFUSED_ERROR })
  DECOY_REPLIES[MAINT_IPC.openReport] = () => MAINT_SESSION_REFUSED_ERROR

  handle(MAINT_IPC.health, async () => gatherMaintHealth(deps))
  handle(MAINT_IPC.repair, async (_e, id: unknown, confirmed: unknown) => {
    const repairId = typeof id === 'string' ? id : ''
    const okConfirm = confirmed === true
    return executeMaintRepair(deps, repairId, okConfirm)
  })
  handle(MAINT_IPC.openReport, async (_e, filePath: unknown) => {
    if (deps.inDecoy?.()) return MAINT_SESSION_REFUSED_ERROR
    if (deps.isLocked?.()) throw new Error(MAINT_LOCKED_ERROR)
    const c = await resolveMaintReportToOpen(deps.reportsDir, filePath)
    if (!c.ok) return c.error
    return deps.openPath(c.path)
  })
}
