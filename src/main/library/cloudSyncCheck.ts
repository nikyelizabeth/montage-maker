/**
 * Library / project / app-data location check against cloud sync folders (SEC item 7).
 * Combines pure path matching with Windows reparse / cloud-placeholder attributes. Never moves files.
 */

import { lstat } from 'node:fs/promises'
import {
  CLOUD_SYNC_WARNING,
  cloudSyncHitSummary,
  matchCloudSyncPath,
  type CloudSyncHit,
  type CloudSyncProvider
} from '../../shared/cloudSyncPaths'

/** Windows FILE_ATTRIBUTE bits that mark cloud placeholders / reparse points. */
const FILE_ATTRIBUTE_REPARSE_POINT = 0x400
const FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS = 0x00400000
const FILE_ATTRIBUTE_RECALL_ON_OPEN = 0x00040000

export type CloudSyncRole = 'library' | 'protected' | 'project' | 'appData'

export interface CloudSyncFinding {
  role: CloudSyncRole
  path: string
  hit: CloudSyncHit
  summary: string
}

export interface CloudSyncReport {
  findings: CloudSyncFinding[]
  /** Non-empty when any finding exists. */
  warning: string | null
  /** Always the same move-Library pointer; UI uses it even when only appData/projects are hit. */
  moveLibraryHint: string
}

export const MOVE_LIBRARY_HINT =
  'To move the Library: Library tab → folder menu → choose a folder outside OneDrive, Dropbox, Google Drive or iCloud. The app never moves files automatically.'

export interface CloudSyncCheckDeps {
  env?: NodeJS.ProcessEnv
  /** Optional attribute reader; defaults to fs.lstat (Windows attrs on Node). */
  attrsOf?: (path: string) => Promise<number | null>
}

async function defaultAttrs(path: string): Promise<number | null> {
  try {
    const st = await lstat(path)
    // Node may expose Windows attributes on Stats when available.
    const any = st as { attributes?: number; isSymbolicLink(): boolean }
    if (typeof any.attributes === 'number') return any.attributes
    if (st.isSymbolicLink()) return FILE_ATTRIBUTE_REPARSE_POINT
    return null
  } catch {
    return null
  }
}

function hitFromAttrs(attrs: number, path: string): CloudSyncHit | null {
  const cloudish =
    (attrs & FILE_ATTRIBUTE_REPARSE_POINT) !== 0 ||
    (attrs & FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS) !== 0 ||
    (attrs & FILE_ATTRIBUTE_RECALL_ON_OPEN) !== 0
  if (!cloudish) return null
  // Path match may still name the provider; otherwise mark as unknown OneDrive-style placeholder.
  const byPath = matchCloudSyncPath(path)
  if (byPath) return { ...byPath, via: 'reparse' }
  return { provider: 'onedrive' as CloudSyncProvider, root: path, via: 'reparse' }
}

/**
 * Checks one path: known sync roots first, then reparse/placeholder attributes.
 */
export async function checkPathForCloudSync(path: string, role: CloudSyncRole, deps: CloudSyncCheckDeps = {}): Promise<CloudSyncFinding | null> {
  if (!path) return null
  const env = deps.env ?? process.env
  let hit = matchCloudSyncPath(path, env)
  if (!hit) {
    const attrs = await (deps.attrsOf ?? defaultAttrs)(path)
    if (attrs != null) hit = hitFromAttrs(attrs, path)
  } else {
    // Still note reparse when present.
    const attrs = await (deps.attrsOf ?? defaultAttrs)(path)
    if (attrs != null && hitFromAttrs(attrs, path)) hit = { ...hit, via: 'reparse' }
  }
  if (!hit) return null
  return { role, path, hit, summary: cloudSyncHitSummary(hit) }
}

/**
 * Scans Library, protected folder roots, project folders and app data. Returns a report for Settings / Library UI.
 */
export async function scanCloudSyncLocations(
  paths: { library?: string; protectedFolders?: string[]; projects?: string[]; appData?: string },
  deps: CloudSyncCheckDeps = {}
): Promise<CloudSyncReport> {
  const findings: CloudSyncFinding[] = []
  const seen = new Set<string>()
  const add = async (role: CloudSyncRole, p: string | undefined): Promise<void> => {
    if (!p || seen.has(p.toLowerCase())) return
    seen.add(p.toLowerCase())
    const f = await checkPathForCloudSync(p, role, deps)
    if (f) findings.push(f)
  }
  await add('library', paths.library)
  for (const p of paths.protectedFolders ?? []) await add('protected', p)
  for (const p of paths.projects ?? []) await add('project', p)
  await add('appData', paths.appData)
  return {
    findings,
    warning: findings.length ? CLOUD_SYNC_WARNING : null,
    moveLibraryHint: MOVE_LIBRARY_HINT
  }
}
