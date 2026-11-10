/**
 * A trailing debounce whose pending call can be flushed (run now, once) instead of dropped.
 * Used for the session autosave: when the app locks, edits from the last second are written, not lost.
 * With `maxWait`, rescheduling never pushes the call later than `maxWait` after the first unsaved
 * schedule, so continuous editing is still written (crash recovery loses at most that long).
 */
export interface DebouncedSave {
  /** (Re)starts the delay; the previous pending call is replaced (but never moved past the maxWait deadline). */
  schedule(): void
  /** Runs the pending call now, once. Does nothing when none is pending. */
  flush(): void
  /** Drops the pending call without running it. */
  cancel(): void
  readonly pending: boolean
}

type Ms = number | (() => number)
const ms = (v: Ms): number => (typeof v === 'function' ? v() : v)

export function createDebouncedSave(run: () => void, delay: Ms, opts: { maxWait?: Ms } = {}): DebouncedSave {
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Fires `maxWait` after the first unsaved schedule; set only while a call is pending. */
  let deadline: ReturnType<typeof setTimeout> | undefined
  let pending = false
  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    if (deadline !== undefined) clearTimeout(deadline)
    timer = undefined
    deadline = undefined
    pending = false
  }
  const fire = (): void => {
    cancel()
    run()
  }
  return {
    schedule() {
      if (timer !== undefined) clearTimeout(timer)
      if (!pending && opts.maxWait !== undefined) deadline = setTimeout(fire, ms(opts.maxWait))
      pending = true
      timer = setTimeout(fire, ms(delay))
    },
    flush() {
      if (!pending) return
      fire()
    },
    cancel,
    get pending() {
      return pending
    }
  }
}
