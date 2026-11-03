// Launcher: how the picker process starts (or reaches) a profile process. No Electron imports, so it is testable
// with fakes. Plan: docs/spec/2026-11-02-profiles-plan.md 2.2, 10.1, 13a(a). Rules enforced here:
//  - the command line carries only the folder id, a random handoff pipe name and a project path (never a name,
//    a hidden profile's location, a password or key material);
//  - anything more travels over a one-shot pipe the CHILD creates (stdin of the GUI exe is unusable, P0);
//  - the child, not the picker, verifies the user's secret: no PIN/password is ever sent here.
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { writeAtomic } from './atomic'
import { ask, randomPipeName, tryAcquire, type HeldLock } from './ipcLock'
import { canStartProfile } from './runRegistry'
import { isFolderId } from './profileContext'
import type { VisibleEntry } from '../shared/profiles'

const HANDOFF_RE = /^mm-handoff-[0-9a-f]{24}$/
const PROJECT_MAX = 1000

export const newHandoffName = (): string => randomPipeName('mm-handoff')
export const isHandoffName = (s: string): boolean => HANDOFF_RE.test(s)

/** Project file argument: a `.json` path, as the file association passes it. */
export const isProjectPath = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= PROJECT_MAX && s.toLowerCase().endsWith('.json') && !s.includes('\n')

export const findProjectArg = (argv: readonly string[]): string | null => argv.slice(1).find((a) => !a.startsWith('--') && isProjectPath(a)) ?? null

// ---- command lines ----

/** Arguments for a profile process. Throws on anything that is not an id, a handoff name or a project path. */
export function profileArgs(folderId: string, handoff: string | null, projectPath: string | null, guest = false): string[] {
  if (!isFolderId(folderId)) throw new Error('bad folder id')
  const out = [`--mm-profile=${folderId}`]
  if (guest) out.push('--mm-guest')
  if (handoff !== null) {
    if (!isHandoffName(handoff)) throw new Error('bad handoff name')
    out.push(`--mm-handoff=${handoff}`)
  }
  if (projectPath !== null) {
    if (!isProjectPath(projectPath)) throw new Error('bad project path')
    out.push(projectPath)
  }
  return out
}

export const pickerArgs = (projectPath: string | null = null): string[] => {
  if (projectPath !== null && !isProjectPath(projectPath)) throw new Error('bad project path')
  return projectPath === null ? ['--mm-picker'] : ['--mm-picker', projectPath]
}

export function parseHandoffName(argv: readonly string[]): string | null {
  for (const a of argv) {
    const m = /^--mm-handoff=(.*)$/.exec(a)
    if (m && isHandoffName(m[1])) return m[1]
  }
  return null
}

// ---- the handoff message ----

export interface HandoffMessage {
  /** Data folder of the profile (hidden profiles keep it only inside their encrypted slot). */
  location?: string
  /** Project the user double-clicked, for the chosen profile to open after its own sign-in. */
  projectPath?: string
  /** Hidden profile only: key material for its slot, so the child can update lastUsed. Zeroed by the sender after use. */
  slotKey?: Buffer
  /** The picker's "+ Add account" with admin approval: after unlocking, the administrator lands on Add profile. */
  intent?: 'add-account'
}

export function encodeHandoff(m: HandoffMessage): string {
  const o: Record<string, string | number> = { v: 1 }
  if (m.intent !== undefined) o['intent'] = m.intent
  if (m.location !== undefined) o['location'] = m.location
  if (m.projectPath !== undefined) o['projectPath'] = m.projectPath
  if (m.slotKey !== undefined) o['slotKey'] = m.slotKey.toString('base64')
  return JSON.stringify(o)
}

/** Strict parse: unknown shapes are refused, never partially trusted. */
export function decodeHandoff(line: string): HandoffMessage | null {
  if (line.length > 4096) return null
  try {
    const o = JSON.parse(line) as Record<string, unknown>
    if (!o || typeof o !== 'object' || o['v'] !== 1) return null
    const m: HandoffMessage = {}
    if ('location' in o) {
      if (typeof o['location'] !== 'string' || !path.isAbsolute(o['location']) || o['location'].length > 400) return null
      m.location = o['location']
    }
    if ('projectPath' in o) {
      if (!isProjectPath(o['projectPath'])) return null
      m.projectPath = o['projectPath']
    }
    if ('intent' in o) {
      if (o['intent'] !== 'add-account') return null
      m.intent = 'add-account'
    }
    if ('slotKey' in o) {
      if (typeof o['slotKey'] !== 'string' || o['slotKey'].length > 200 || !/^[A-Za-z0-9+/=]+$/.test(o['slotKey'])) return null
      m.slotKey = Buffer.from(o['slotKey'], 'base64')
    }
    return m
  } catch {
    return null
  }
}

/**
 * Child side: create the one-shot pipe, accept the first valid message, answer ok/failed, close. Resolves with the
 * message, or null after `timeoutMs` (the picker never came) or when the pipe could not be created.
 */
export async function receiveHandoff(name: string, timeoutMs = 60_000): Promise<HandoffMessage | null> {
  if (!isHandoffName(name)) return null
  return new Promise((resolve) => {
    let lock: HeldLock | null = null
    let done = false
    const finish = (m: HandoffMessage | null): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      void (lock?.release() ?? Promise.resolve()).then(() => resolve(m))
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    void tryAcquire(name, (line, reply) => {
      if (done) return reply('failed')
      const m = decodeHandoff(line)
      reply(m ? 'ok' : 'failed')
      if (m) finish(m)
    }).then((l) => {
      lock = l
      if (!l) finish(null)
      else if (done) void l.release()
    })
  })
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Picker side: retry until the child's pipe exists, send once, require the 'ok' ack. The caller's key buffer is zeroed after. */
export async function sendHandoff(name: string, msg: HandoffMessage, totalMs = 30_000, stepMs = 100): Promise<boolean> {
  if (!isHandoffName(name)) return false
  const line = encodeHandoff(msg)
  const end = Date.now() + totalMs
  try {
    while (Date.now() < end) {
      const r = await ask(name, line, 3000)
      if (r === 'ok') return true
      if (r === 'failed') return false
      await sleep(stepMs)
    }
    return false
  } finally {
    msg.slotKey?.fill(0)
  }
}

// ---- reaching a profile that already runs ----

const OPEN_PREFIX = 'open:'
const OPEN_ADD_PREFIX = 'open-add:'

/** Line sent to the guard pipe of a running profile. Only a project path may travel; the running process shows its own lock screen. */
export const encodeOpenLine = (projectPath: string | null, intent?: 'add-account'): string =>
  (intent ? OPEN_ADD_PREFIX : OPEN_PREFIX) + (projectPath !== null && isProjectPath(projectPath) ? projectPath : '')
export function decodeOpenLine(line: string): { project: string | null; intent?: 'add-account' } | null {
  const add = line.startsWith(OPEN_ADD_PREFIX)
  if (!add && !line.startsWith(OPEN_PREFIX)) return null
  const p = line.slice(add ? OPEN_ADD_PREFIX.length : OPEN_PREFIX.length)
  const project = p === '' ? null : isProjectPath(p) ? p : null
  return add ? { project, intent: 'add-account' } : { project }
}

// ---- launch planning ----

export interface LaunchDeps {
  /** Is a process alive on this profile's data-folder guard? */
  isRunning(id: string): Promise<boolean>
  /** Live profile processes (all folders). */
  liveCount(): Promise<number>
  cap: number
  /** Delivers the open line to the running process; resolves true when acknowledged. */
  deliverToRunning(id: string, projectPath: string | null, intent?: 'add-account'): Promise<boolean>
  /** Starts the profile process with these arguments (detached, no stdio). */
  spawn(args: string[]): void
  /** Sends the handoff message to the new process; true when it acknowledged. */
  send(handoff: string, msg: HandoffMessage): Promise<boolean>
}

export type LaunchResult = 'reached' | 'started' | 'cap' | 'failed'

export async function launchProfile(
  deps: LaunchDeps,
  entry: { id: string; location?: string; guest?: boolean },
  projectPath: string | null,
  intent?: 'add-account'
): Promise<LaunchResult> {
  if (await deps.isRunning(entry.id)) return (await deps.deliverToRunning(entry.id, projectPath, intent)) ? 'reached' : 'failed'
  if (!canStartProfile(await deps.liveCount(), deps.cap)) return 'cap'
  const handoff = newHandoffName()
  deps.spawn(profileArgs(entry.id, handoff, null, entry.guest === true))
  const msg: HandoffMessage = {}
  if (intent) msg.intent = intent
  if (entry.location) msg.location = entry.location
  if (projectPath !== null) msg.projectPath = projectPath
  return (await deps.send(handoff, msg)) ? 'started' : 'failed'
}

// ---- picker start-up ----

export interface PickerPrefs {
  /** One visible profile and nothing hidden to type: skip the window and open it. */
  openAutomatically: boolean
  /** Hidden profiles can exist (set once the first one is created): the window must stay available to type a username. */
  hiddenPossible: boolean
}
export const defaultPickerPrefs = (): PickerPrefs => ({ openAutomatically: false, hiddenPossible: false })

export function normalizePickerPrefs(o: unknown): PickerPrefs {
  const p = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
  return { openAutomatically: p['openAutomatically'] === true, hiddenPossible: p['hiddenPossible'] === true }
}

export async function readPickerPrefs(dir: string): Promise<PickerPrefs> {
  try {
    return normalizePickerPrefs(JSON.parse(await readFile(path.join(dir, 'picker.json'), 'utf8')))
  } catch {
    return defaultPickerPrefs()
  }
}

export const writePickerPrefs = (dir: string, p: PickerPrefs): Promise<void> => writeAtomic(path.join(dir, 'picker.json'), JSON.stringify(p))

/** Picker without a window when there is exactly one listed profile, the user asked for it and no hidden profile can be typed. */
export function chooseStart(visible: readonly VisibleEntry[], prefs: PickerPrefs): { kind: 'auto'; entry: VisibleEntry } | { kind: 'show' } {
  if (visible.length === 1 && prefs.openAutomatically && !prefs.hiddenPossible) return { kind: 'auto', entry: visible[0] }
  return { kind: 'show' }
}

// ---- windowless keep-running ----

/** After sign-out a profile process lingers without a window only while its queue still has work (and the user chose keep-running). */
export const shouldLinger = (o: { keepRunning: boolean; jobsRunning: boolean }): boolean => o.keepRunning && o.jobsRunning

// ---- Windows identity ----

/** Per-profile AppUserModelId: notifications and taskbar grouping are keyed by it; it carries a hash, never the id or name. */
export function profileAumid(base: string, folderId: string): string {
  return `${base}.p${createHash('sha256').update('mm:aumid:v1|' + folderId).digest('hex').slice(0, 12)}`
}
export const pickerAumid = (base: string): string => `${base}.picker`
