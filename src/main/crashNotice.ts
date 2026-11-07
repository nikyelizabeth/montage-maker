import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Clean-shutdown marker (PQ-1). It holds only a flag and a start time, never a path or a name, so it is safe in every
 * profile. At start we read the previous run's flag and then mark this run as "running"; a normal quit clears it. If the
 * flag was still set at the next start, the previous run ended without a clean exit and the app shows a calm notice.
 */
export interface RunMarker { running: boolean; startedAt: string }

const file = (dir: string): string => join(dir, 'logs', 'run-state.json')

export function readRunMarker(dir: string): RunMarker | null {
  try {
    const j = JSON.parse(readFileSync(file(dir), 'utf8')) as Partial<RunMarker>
    if (typeof j.running !== 'boolean') return null
    return { running: j.running, startedAt: typeof j.startedAt === 'string' ? j.startedAt : '' }
  } catch {
    return null
  }
}

function write(dir: string, m: RunMarker): void {
  try {
    mkdirSync(join(dir, 'logs'), { recursive: true })
    writeFileSync(file(dir), JSON.stringify(m), 'utf8')
  } catch { /* diagnostics must never stop the app */ }
}

/** Call once at start. Returns the previous run's start time when it did not exit cleanly, otherwise null. */
export function beginRun(dir: string, now: Date = new Date()): { previousCrashAt: string | null } {
  const prev = readRunMarker(dir)
  write(dir, { running: true, startedAt: now.toISOString() })
  return { previousCrashAt: prev?.running ? prev.startedAt || 'unknown' : null }
}

/** Call at the end of a normal shutdown. */
export function endRunCleanly(dir: string, now: Date = new Date()): void {
  write(dir, { running: false, startedAt: now.toISOString() })
}
