import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { createLogger, newCorrelationId, type Logger, type LogProcess } from './diagnosticsLog'

/**
 * Local crash capture (PQ-1). Nothing here talks to a network: the Electron crash reporter runs with uploadToServer
 * false, and the content-free event log records which process went away and why (reason and exit code only).
 *
 * Native minidumps can hold process memory, which in a protected profile may include keys or decrypted media, and
 * Electron writes them in plain text. So dumps are written only for an ordinary (unlocked, unencrypted) data folder:
 * not for any folder that has a vault (lock/encryption configured) and not for any profile process. Those folders
 * still get the content-free event log. This is the safe choice the task asks for until dumps can be encrypted
 * before they reach disk.
 */
export function crashDumpsAllowed(dataDir: string, roleKind: string): boolean {
  if (roleKind !== 'legacy') return false
  return !existsSync(join(dataDir, 'vault.json'))
}

/**
 * Protected areas can be unlocked in an ordinary (no-vault) folder, so a dump can still capture decrypted data. The crash
 * reporter cannot be stopped once started, so the rule is: while any protected area is unlocked a marker file holds the time
 * it first opened; a crash leaves the marker behind, and the next start deletes every dump written since then (a clean
 * lock removes the marker). Dumps stay local and are never uploaded.
 */
export const PROTECTED_OPEN_MARKER = 'protected-open.json'
const DUMP_SUBDIRS = ['', 'completed', 'pending', 'new', 'reports']
const DUMP_EXT = /\.(dmp|meta)$/i

export function markProtectedOpen(dataDir: string, nowMs: number = Date.now()): void {
  const p = join(dataDir, PROTECTED_OPEN_MARKER)
  try {
    if (existsSync(p)) return
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(p, JSON.stringify({ since: nowMs }), 'utf8')
  } catch {
    /* best effort: a missing marker only means no scrub */
  }
}

export function clearProtectedOpen(dataDir: string): void {
  try {
    rmSync(join(dataDir, PROTECTED_OPEN_MARKER), { force: true })
  } catch {
    /* ignore */
  }
}

/** The recorded time a protected area opened, or null when none was left open. A garbled marker counts as "since the start of time" (safest: scrub). */
export function readProtectedOpen(dataDir: string): number | null {
  const p = join(dataDir, PROTECTED_OPEN_MARKER)
  if (!existsSync(p)) return null
  try {
    const v = Number((JSON.parse(readFileSync(p, 'utf8')) as { since?: unknown }).since)
    return Number.isFinite(v) && v >= 0 ? v : 0
  } catch {
    return 0
  }
}

/** Deletes dumps (and their .meta files) written since the marker time; ignores anything it cannot read or remove. */
export function scrubDumpsSince(dumpsDir: string, sinceMs: number): number {
  let removed = 0
  for (const sub of DUMP_SUBDIRS) {
    const dir = sub ? join(dumpsDir, sub) : dumpsDir
    let names: string[]
    try {
      names = readdirSync(dir)
    } catch {
      continue
    }
    for (const n of names) {
      if (!DUMP_EXT.test(n)) continue
      const f = join(dir, n)
      try {
        const st = statSync(f)
        // 2 s of slack: the marker is written by a poll, so a dump can predate it by a moment.
        if (st.isFile() && st.mtimeMs >= sinceMs - 2000) {
          rmSync(f, { force: true })
          removed++
        }
      } catch {
        /* ignore */
      }
    }
  }
  return removed
}

/** Start-up rule: if the previous run ended with a protected area unlocked, scrub the dumps from that period. */
export function scrubAfterProtectedRun(dataDir: string, dumpsDir: string): number {
  const since = readProtectedOpen(dataDir)
  if (since === null) return 0
  const n = scrubDumpsSince(dumpsDir, since)
  clearProtectedOpen(dataDir)
  return n
}

/** Tracks "a protected area is unlocked" transitions (called from a cheap poll): writes/clears the marker. */
export function createProtectedDumpGuard(dataDir: string, now: () => number = Date.now): (anyUnlocked: boolean) => void {
  let open = false
  return (anyUnlocked) => {
    if (anyUnlocked === open) return
    open = anyUnlocked
    if (anyUnlocked) markProtectedOpen(dataDir, now())
    else clearProtectedOpen(dataDir)
  }
}

/** Held on purpose so the planted key stays in this process's memory until it crashes (test hook only). */
let plantedKey: Buffer | null = null

/**
 * Test-only (caller gates with testPlantKey): holds a random key in memory, writes its hex to `<dataDir>/planted-key.hex` for the
 * scanner, and marks a protected area open exactly as an unlock would. Returns the hex.
 */
export function plantTestKey(dataDir: string): string {
  plantedKey = randomBytes(32)
  const hex = plantedKey.toString('hex')
  writeFileSync(join(dataDir, 'planted-key.hex'), hex, 'utf8')
  markProtectedOpen(dataDir)
  return hex
}

/** Where WerAddExcludedApplication records opt-outs (HKCU, so no admin rights are needed). */
export const WER_EXCLUDED_KEY = 'HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting\\ExcludedApplications'

/**
 * Asks Windows Error Reporting never to report crashes of `exeName` (same effect as WerAddExcludedApplication, written
 * directly so it needs no native call). Called from the control thread at first launch for the key vault exe, whose
 * memory holds keys. Returns true when the value is in place; false on non-Windows or any registry failure (best effort).
 */
export function excludeFromWer(exeName: string, run: (file: string, args: string[]) => void = defaultRegRun): boolean {
  if (process.platform !== 'win32' || !/^[\w.-]+\.exe$/i.test(exeName)) return false
  try {
    run('reg.exe', ['add', WER_EXCLUDED_KEY, '/v', exeName, '/t', 'REG_DWORD', '/d', '1', '/f'])
    return true
  } catch {
    return false
  }
}

function defaultRegRun(file: string, args: string[]): void {
  execFileSync(file, args, { stdio: 'ignore', windowsHide: true, timeout: 10000 })
}

export interface CrashApp {
  crashReporter: { start(o: { uploadToServer: boolean; submitURL: string; compress?: boolean; ignoreSystemCrashHandler?: boolean }): void }
}

let logger: Logger | null = null
export const diagLog = (): Logger | null => logger

/**
 * Starts the local log and, where allowed, the local-only native crash reporter. Call once, before app ready.
 * Returns the logger. Strict (no path text) redaction is used for every folder: a log must be safe to put in a bundle.
 */
export function startDiagnostics(opts: { dataDir: string; roleKind: string; crash: CrashApp['crashReporter']; processRef?: NodeJS.Process }): Logger {
  const lg = createLogger({ dir: join(opts.dataDir, 'logs'), protectedProfile: true })
  logger = lg
  const dumps = crashDumpsAllowed(opts.dataDir, opts.roleKind)
  if (dumps) {
    try {
      opts.crash.start({ uploadToServer: false, submitURL: '', compress: true, ignoreSystemCrashHandler: true })
    } catch (e) {
      lg.error('main', 'crash-reporter-start-failed', e)
    }
  }
  lg.log('info', 'main', 'diagnostics.start', undefined, { nativeDumps: dumps })
  const p = opts.processRef ?? process
  p.on('uncaughtException', (err) => lg.error('main', 'uncaught-exception', err))
  p.on('unhandledRejection', (reason) => lg.error('main', 'unhandled-rejection', reason))
  return lg
}

/** Records a process that went away: reason and exit code only, never anything about its content. */
export function logProcessGone(proc: LogProcess, d: { reason?: string; exitCode?: number; type?: string; name?: string }, cid: string = newCorrelationId()): void {
  if (!logger) return
  const level = d.reason === 'clean-exit' ? 'info' : 'error'
  logger.log(level, proc, 'process-gone', undefined, { reason: d.reason ?? 'unknown', exitCode: d.exitCode ?? null, type: d.type ?? null }, cid)
}
