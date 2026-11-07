/** Option A (owner 2026-11-06): bounded pre-revocation flush of pending MIDI on INTENTIONAL lock/logout/quit.
 * Registry of one flusher closure; never holds keys, packets or paths. Fails closed: on deadline or error the
 * registered revoke() runs synchronously and the take stays retained/interrupted for explicit recovery.
 */
export interface MidiLockFlusher {
  /** Drain, encrypt with the protected path and fsync before resolving; runs while authority is still current. */
  flush: () => Promise<void>
  /** Synchronous authority revocation; must not throw. */
  revoke: () => void
}
export type MidiFlushResult = 'none' | 'flushed' | 'failed' | 'timeout'

export const MIDI_LOCK_FLUSH_DEADLINE_MS = 250
let flusher: MidiLockFlusher | null = null
let inflight: Promise<MidiFlushResult> | null = null

export function registerMidiFlusher(next: MidiLockFlusher): () => void {
  flusher = next
  return () => { if (flusher === next) flusher = null } // idempotent, never clears a newer registration
}
export const hasMidiFlusher = (): boolean => flusher !== null
/** Synchronous revoke for non-intentional/immediate locks (minimize, sleep, any lock() call); never throws. */
export function revokeMidiNow(): void {
  try { flusher?.revoke() } catch { /* fail closed regardless */ }
}
/** True from the synchronous start of a flush until it settles; capture start() refuses meanwhile. */
export const midiFlushInProgress = (): boolean => inflight !== null

export function flushMidiBeforeRevocation(deadlineMs = MIDI_LOCK_FLUSH_DEADLINE_MS): Promise<MidiFlushResult> {
  if (inflight) return inflight // single flight: a second lock mid-flush shares the first deadline
  const target = flusher
  if (!target) return Promise.resolve('none')
  const run = new Promise<MidiFlushResult>(resolve => {
    let settled = false
    const done = (result: MidiFlushResult): void => {
      if (settled) return
      settled = true; clearTimeout(timer)
      if (result !== 'flushed') { try { target.revoke() } catch { /* fail closed regardless */ } }
      resolve(result)
    }
    const timer = setTimeout(() => done('timeout'), Math.max(0, deadlineMs))
    let started: Promise<void>
    try { started = target.flush() } catch { done('failed'); return }
    started.then(() => done('flushed'), () => done('failed'))
  }).finally(() => { inflight = null })
  inflight = run
  return run
}
