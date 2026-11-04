// Which role this process plays (legacy, picker, profile) and the per-role paths. No Electron imports, so it is
// testable on its own. Parsed from argv BEFORE app.setPath('userData'). The command line carries only the folder
// id (16 hex), never a name, a location of a hidden profile or a secret (docs/spec/2026-11-02-profiles-plan.md 1, 2.1, 10).
import { readdir, rm } from 'node:fs/promises'
import path from 'node:path'

/** `guest`: a temporary session in `<root>\guest\<id>` (guest.ts); it only ever narrows what the process may do. */
export type Role = { kind: 'legacy' } | { kind: 'picker' } | { kind: 'profile'; folderId: string; guest?: boolean }

const ID_RE = /^[0-9a-f]{16}$/

export const isFolderId = (s: string): boolean => ID_RE.test(s)

/** Role from the command line. A malformed profile flag is ignored (legacy), never trusted. */
export function parseRole(argv: readonly string[]): Role {
  let picker = false
  const guest = argv.includes('--mm-guest')
  for (const a of argv) {
    if (a === '--mm-picker') picker = true
    const m = /^--mm-profile=(.*)$/.exec(a)
    if (m && isFolderId(m[1])) return guest ? { kind: 'profile', folderId: m[1], guest: true } : { kind: 'profile', folderId: m[1] }
  }
  return picker ? { kind: 'picker' } : { kind: 'legacy' }
}

export const isGuestRole = (r: Role = role): boolean => r.kind === 'profile' && r.guest === true

let role: Role = { kind: 'legacy' }
export const setRole = (r: Role): void => {
  role = r
}
export const getRole = (): Role => role

/** `%APPDATA%\<data folder> Profiles` (stable: "Montage Maker Stable Profiles", dev: "Montage Maker Dev Profiles"). */
export const registryRoot = (appData: string, dataFolder: string): string => path.join(appData, `${dataFolder} Profiles`)

export const pickerUserData = (root: string): string => path.join(root, 'picker-data')

/** Default folder of a profile process (the chosen location of a moved profile comes with the registry, later). */
export const profileUserData = (root: string, folderId: string): string => path.join(root, folderId)

/**
 * Role at start-up: an explicit role flag wins; otherwise a registry on disk (profiles were set up) makes this
 * process the picker. No registry = legacy mode, exactly today's behaviour.
 */
export function resolveRole(argv: readonly string[], registryPresent: boolean): Role {
  const r = parseRole(argv)
  return r.kind === 'legacy' && registryPresent ? { kind: 'picker' } : r
}

const isUnder = (child: string, parent: string): boolean => {
  const rel = path.relative(path.resolve(parent), path.resolve(child))
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel)
}

/**
 * An isolated (MONTAGE_USER_DATA) run may use profiles only with MM_PROFILES_TEST=1 AND both the data folder and the
 * registry root (MM_PROFILES_ROOT) strictly inside the temp folder. Never true for real data folders.
 */
export function profilesTestAllowed(env: NodeJS.ProcessEnv, tmp: string): boolean {
  const data = env['MONTAGE_USER_DATA']
  const root = env['MM_PROFILES_ROOT']
  return env['MM_PROFILES_TEST'] === '1' && !!data && !!root && isUnder(data, tmp) && isUnder(root, tmp)
}

/** Registry root; isolated runs may point it elsewhere with MM_PROFILES_ROOT (so a test family never meets real profiles). */
export const profilesRootFor = (appData: string, dataFolder: string, env: NodeJS.ProcessEnv = process.env): string =>
  env['MM_PROFILES_ROOT'] || registryRoot(appData, dataFolder)

/**
 * Machine-wide models folder, shared by all profiles (public model files, no user data): `%APPDATA%\<data folder> Models`,
 * a sibling of the registry root, never inside a profile. Isolated runs (MONTAGE_USER_DATA) use a `models` folder inside
 * that throwaway folder, so a test never reaches the real one. `MM_MODELS_DIR` overrides everything (see `modelsRoot`).
 */
export function modelsDefaultRoot(appData: string, dataFolder: string, env: NodeJS.ProcessEnv = process.env): string {
  const iso = env['MONTAGE_USER_DATA']
  return iso ? path.join(iso, 'models') : path.join(appData, `${dataFolder} Models`)
}

/** userData for a role; legacy keeps today's folder exactly. `root` overrides the registry root (tests, MM_PROFILES_ROOT). */
export function userDataFor(r: Role, appData: string, dataFolder: string, root?: string): string {
  if (r.kind === 'legacy') return path.join(appData, dataFolder)
  root ??= registryRoot(appData, dataFolder)
  if (r.kind === 'picker') return pickerUserData(root)
  return r.guest ? path.join(root, 'guest', r.folderId) : profileUserData(root, r.folderId)
}

/** Temp work folder name: legacy = the channel's name unchanged; others get their own sibling folder. */
export function workFolderName(base: string, r: Role = role): string {
  if (r.kind === 'legacy') return base
  return r.kind === 'picker' ? `${base}-picker` : `${base}-${r.folderId}`
}

/**
 * Whether Electron's single-instance lock is requested. Isolated runs (MONTAGE_USER_DATA) skip it unless
 * MM_ENABLE_LOCK=1, so the lock can be tested with throwaway folders.
 */
export const lockEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => !env['MONTAGE_USER_DATA'] || env['MM_ENABLE_LOCK'] === '1'

/** Name of the guard pipe for a data folder (keyed by folder id, never by path spelling). */
export const guardPipeName = (r: Role = role): string =>
  r.kind === 'profile' ? `mm-data-${r.folderId}` : r.kind === 'picker' ? 'mm-data-picker' : 'mm-data-legacy'

/**
 * Removes work folders of OTHER profiles whose owner is gone. Never touches the caller's own folder
 * (cleanStaleWork handles that) and never a folder whose owner is alive. `isAlive` gets the folder id.
 * Not wired to start-up until the run registry (P3) gives every process an owner pipe.
 */
export async function sweepDeadProfileWork(tmp: string, base: string, ownFolderId: string | null, isAlive: (id: string) => Promise<boolean>): Promise<string[]> {
  const removed: string[] = []
  const entries = await readdir(tmp, { withFileTypes: true }).catch(() => [])
  const prefix = `${base}-`
  for (const e of entries) {
    if (!e.isDirectory() || !e.name.startsWith(prefix)) continue
    const id = e.name.slice(prefix.length)
    if (!isFolderId(id) || id === ownFolderId) continue
    if (await isAlive(id)) continue
    await rm(path.join(tmp, e.name), { recursive: true, force: true }).catch(() => {})
    removed.push(e.name)
  }
  return removed
}
