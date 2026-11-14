/**
 * FIX-DAW-G2-review #5: when the "<plugin> turned on N outputs; ... silent" notice may show. It is honest only for a
 * report the host made about the CURRENT request: never while the slot is (re)starting, and never between a change of
 * the highest ticked output (main restarts the instrument with the new count) and the host's next ready report.
 *
 * Phases (kept by the Outputs section): 'idle' = the last report is current; 'sent' = the count changed, no restart seen
 * yet; 'restarting' = the slot went pending/starting after the change. A ready report after a restart, or a new bus count
 * from the host, ends the wait.
 */
export type OutputsWait = 'idle' | 'sent' | 'restarting'

const STARTING = new Set(['pending', 'starting'])
const RUNNING = new Set(['ready', 'restarted'])

/** Next wait phase for a slot runtime report (`state`, `outputs`) compared with the outputs value seen when waiting began. */
export function nextOutputsWait(wait: OutputsWait, state: string | undefined, outputs: number | undefined, outputsAtChange: number | undefined): OutputsWait {
  if (wait === 'idle') return 'idle'
  if (state !== undefined && STARTING.has(state)) return 'restarting'
  if (wait === 'restarting' && state !== undefined && RUNNING.has(state)) return 'idle'
  if (wait === 'sent' && state !== undefined && RUNNING.has(state) && outputs !== outputsAtChange) return 'idle'
  return wait
}

/** True when the "channels after Output N are silent" notice is truthful now. */
export function silentOutputsNotice(p: { state: string | undefined; wait: OutputsWait; enabled: number | undefined; top: number }): boolean {
  if (p.wait !== 'idle') return false
  if (p.state === undefined || !RUNNING.has(p.state)) return false
  return p.enabled !== undefined && p.top > 0 && p.enabled < p.top + 1
}
