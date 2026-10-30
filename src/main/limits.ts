import os from 'node:os'

/** A counting semaphore; `run` waits for a free slot, and gives up early if the signal aborts. */
export class Semaphore {
  private active = 0
  private waiting: (() => void)[] = []

  constructor(private limit: number) {}

  setLimit(limit: number): void {
    this.limit = Math.max(1, Math.floor(limit))
    this.drain()
  }

  get size(): number {
    return this.limit
  }

  private drain(): void {
    while (this.active < this.limit && this.waiting.length) {
      this.active++
      this.waiting.shift()!()
    }
  }

  async run<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) throw new Error('cancelled')
    await new Promise<void>((resolve, reject) => {
      const start = (): void => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }
      const onAbort = (): void => {
        const i = this.waiting.indexOf(start)
        if (i >= 0) this.waiting.splice(i, 1)
        reject(new Error('cancelled'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      this.waiting.push(start)
      this.drain()
    })
    try {
      return await fn()
    } finally {
      this.active--
      this.drain()
    }
  }
}

export const CPU_COUNT = Math.max(1, os.availableParallelism?.() ?? os.cpus().length)

/** Metadata probes (ffprobe processes / image header reads). */
export const probeLimit = new Semaphore(6)
/** Library thumbnails, kept separate so browsing stays responsive while jobs run. */
export const thumbLimit = new Semaphore(3)
/** Heavy work: conversions and render segments. Adjustable in settings. */
export const taskLimit = new Semaphore(2)

/** x264/filter threads per heavy ffmpeg process so parallel tasks don't oversubscribe the CPU. */
export const threadsPerTask = (): number => Math.max(2, Math.floor(CPU_COUNT / taskLimit.size))

export function setTaskConcurrency(n: number): void {
  taskLimit.setLimit(Math.min(4, Math.max(1, n)))
}

/** Runs `fn` over `items` with at most `limit` in flight, stopping early on abort. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      if (signal?.aborted) throw new Error('cancelled')
      const i = next++
      results[i] = await fn(items[i], i)
    }
  })
  await Promise.all(workers)
  return results
}
