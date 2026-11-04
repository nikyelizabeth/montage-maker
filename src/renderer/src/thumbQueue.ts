/**
 * Bounded, cancellable work queue for thumbnail requests.
 * Cards scrolled out of view cancel their request before it starts, so a fast scroll over thousands of
 * items never piles up IPC calls; newest requests run first (what is on screen now matters most).
 */
export interface ThumbQueue {
  /** Queue `run`; returns a cancel function (cancelling a started job just ignores its result). */
  enqueue: <T>(run: () => Promise<T>, done: (r: T) => void, fail: () => void) => () => void
  stats: () => { pending: number; active: number }
}

export function createThumbQueue(limit = 6): ThumbQueue {
  type Job = { start: () => void }
  const pending: Job[] = []
  let active = 0
  const pump = (): void => {
    while (active < limit && pending.length) pending.pop()!.start()
  }
  return {
    enqueue(run, done, fail) {
      let cancelled = false
      const job: Job = {
        start: () => {
          active++
          run()
            .then((r) => !cancelled && done(r))
            .catch(() => !cancelled && fail())
            .finally(() => {
              active--
              pump()
            })
        }
      }
      pending.push(job)
      pump()
      return () => {
        cancelled = true
        const i = pending.indexOf(job)
        if (i >= 0) pending.splice(i, 1)
      }
    },
    stats: () => ({ pending: pending.length, active })
  }
}

export const thumbQueue = createThumbQueue(6)
