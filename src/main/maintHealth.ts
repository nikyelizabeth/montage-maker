/**
 * Maintenance centre main helpers: read last maint:check report, plan/apply own-temp prune.
 * Wire with ipc handle('maint:…') from index in a follow-up (preload + prefs outside Owns).
 * Never deletes outside the allowlisted temp names; never runs without authorizeRepair confirm.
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

const MAINT_FILE_RE = /^MAINT-(\d{4}-\d{2}-\d{2})\.md$/i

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
  /** Remove one relative temp path under tempRoot (tests inject a fake). */
  removeTempEntry?: (relName: string) => Promise<void>
  /** List temp entries for prune planning (tests inject). */
  listTempEntries?: () => Promise<MaintTempEntry[]>
  now?: () => number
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

async function defaultListTempEntries(tempRoot: string): Promise<MaintTempEntry[]> {
  const out: MaintTempEntry[] = []
  if (!(await pathExists(tempRoot))) return out
  const top = await fs.readdir(tempRoot, { withFileTypes: true })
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
        const newestMs = await newestMtime(full)
        out.push({ name: rel, isDir: true, newestMs })
      }
      continue
    }
    if (!isOwnTempName(name)) continue
    const full = path.join(tempRoot, name)
    out.push({ name, isDir: true, newestMs: await newestMtime(full) })
  }
  return out
}

async function newestMtime(root: string): Promise<number> {
  let newest = 0
  const walk = async (dir: string, depth: number): Promise<void> => {
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = path.join(dir, e.name)
      try {
        const st = await fs.stat(p)
        if (st.mtimeMs > newest) newest = st.mtimeMs
        if (e.isDirectory() && depth < 3) await walk(p, depth + 1)
      } catch {
        /* skip */
      }
    }
  }
  try {
    const st = await fs.stat(root)
    newest = st.mtimeMs
  } catch {
    return 0
  }
  await walk(root, 0)
  return newest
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
  const gate = authorizeRepair(id, confirmed)
  if (!gate.ok) return { ok: false, error: gate.error }
  const { action } = gate

  if (action.storageKind) {
    if (!deps.clearStorage) return { ok: false, error: 'Storage clear is not available.' }
    // Refuse backups even if a caller invents an id — catalogue has no backups action.
    if (action.storageKind === 'backups') {
      return { ok: false, error: 'Project backups are not cleared from the Maintenance centre.' }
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
        if (!isOwnTempName(rel)) throw new Error('Refused: name is not an allowlisted temp folder.')
        const full = path.join(deps.tempRoot, ...rel.split('/'))
        const resolved = path.resolve(full)
        const root = path.resolve(deps.tempRoot)
        if (resolved !== root && !resolved.startsWith(root + path.sep)) {
          throw new Error('Refused: path escapes temp root.')
        }
        await fs.rm(resolved, { recursive: true, force: true })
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

/** IPC channel names for the follow-up wiring task. */
export const MAINT_IPC = {
  health: 'maint:health',
  repair: 'maint:repair',
  openReport: 'maint:openReport'
} as const
