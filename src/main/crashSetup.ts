import { existsSync } from 'node:fs'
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
