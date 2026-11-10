/**
 * A trailing debounce whose pending call can be flushed (run now, once) instead of dropped.
 * Used for the session autosave: when the app locks, edits from the last second are written, not lost.
 */
export interface DebouncedSave {
  /** (Re)starts the delay; the previous pending call is replaced. */
  schedule(): void
  /** Runs the pending call now, once. Does nothing when none is pending. */
  flush(): void
  /** Drops the pending call without running it. */
  cancel(): void
  readonly pending: boolean
}

export function createDebouncedSave(run: () => void, delay: number | (() => number)): DebouncedSave {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending = false
  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    pending = false
  }
  return {
    schedule() {
      if (timer !== undefined) clearTimeout(timer)
      pending = true
      timer = setTimeout(() => {
        timer = undefined
        pending = false
        run()
      }, typeof delay === 'function' ? delay() : delay)
    },
    flush() {
      if (!pending) return
      cancel()
      run()
    },
    cancel,
    get pending() {
      return pending
    }
  }
}
