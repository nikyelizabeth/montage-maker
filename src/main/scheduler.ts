import type { Budget, GpuInfo, HardwareInfo } from '../shared/perf'

/**
 * One app-wide budget for everything that spends CPU threads, memory or GPU encoder sessions:
 * library metadata reads, thumbnails, conversions, montage clip segments and final encodes.
 *
 * Work asks for a grant and waits until it fits. Interactive work (thumbnails the user is looking at)
 * always has a small reserve so browsing stays responsive while jobs run, and lower-priority work
 * is held back while higher-priority work is waiting for the same resources.
 */

export type Priority = 'interactive' | 'normal' | 'background'
/** Each lane has its own cap on top of the shared budget. */
export type Lane = 'probe' | 'thumb' | 'work' | 'segment' | 'encode' | 'bench' | 'index'

export interface Want {
  lane: Lane
  priority: Priority
  /** CPU thread tokens; also the value to pass to FFmpeg's `-threads`. */
  threads?: number
  memMB?: number
  /** Hardware encoder device key such as 'nvenc:0'. */
  gpu?: string | null
  gpuMemMB?: number
}

const RANK: Record<Priority, number> = { interactive: 0, normal: 1, background: 2 }
const RESERVE_THREADS = 2
const RESERVE_MEM_MB = 512
const SESSIONS: Record<string, number> = { nvenc: 3, qsv: 2, amf: 2 }

interface Waiter {
  want: Want
  seq: number
  start: () => void
}

interface Limits {
  threads: number
  memMB: number
  lanes: Record<Lane, number>
}

const LANE_LABELS: Record<Lane, string> = {
  probe: 'reading file details',
  thumb: 'making thumbnails',
  work: 'converting',
  segment: 'preparing clips',
  encode: 'encoding final video',
  bench: 'benchmark',
  index: 'analysing media'
}

class Scheduler {
  private global: Limits = { threads: 4, memMB: 2048, lanes: { probe: 4, thumb: 2, work: 2, segment: 3, encode: 1, bench: 1, index: 1 } }
  private job: { threads: number; memMB: number; lanes: Partial<Record<Lane, number>> } | null = null
  private threads = 0
  private memMB = 0
  private lanes: Record<Lane, number> = { probe: 0, thumb: 0, work: 0, segment: 0, encode: 0, bench: 0, index: 0 }
  private gpu = new Map<string, { sessions: number; memMB: number }>()
  private gpuMemCap = new Map<string, number>()
  private queue: Waiter[] = []
  private seq = 0

  /** Interactive and default limits from the current performance mode. */
  configure(b: Budget): void {
    this.global = {
      threads: b.threads,
      memMB: b.memoryMB,
      lanes: { probe: b.scan, thumb: b.thumbs, work: b.workers, segment: b.segmentWorkers, encode: 1, bench: 1, index: 1 }
    }
    this.dispatch()
  }

  /** A running job keeps the limits it was queued with, even if the mode changes meanwhile. */
  setJobBudget(b: Pick<Budget, 'threads' | 'memoryMB' | 'workers' | 'segmentWorkers'> | null): void {
    this.job = b ? { threads: b.threads, memMB: b.memoryMB, lanes: { work: b.workers, segment: b.segmentWorkers } } : null
    this.dispatch()
  }

  /** GPU memory caps per encoder device (half of dedicated memory, or 1 GB when unknown or shared). */
  configureGpus(hw: HardwareInfo): void {
    this.gpuMemCap.clear()
    for (const t of hw.tests) {
      if (t.role !== 'encode' || !t.ok) continue
      const g: GpuInfo | undefined = hw.gpus.find((x) => x.index === t.gpu)
      this.gpuMemCap.set(`${t.kind}:${t.device}`, g?.memoryBytes ? Math.round(g.memoryBytes / 1048576 / 2) : 1024)
    }
  }

  private threadLimit(): number {
    return this.job?.threads ?? this.global.threads
  }
  private memLimit(): number {
    return this.job?.memMB ?? this.global.memMB
  }
  private laneLimit(l: Lane): number {
    return this.job?.lanes[l] ?? this.global.lanes[l]
  }

  private fits(w: Want): 'ok' | 'lane' | 'resources' {
    if (this.lanes[w.lane] >= this.laneLimit(w.lane)) return 'lane'
    const interactive = w.priority === 'interactive'
    const t = w.threads ?? 0
    if (t && this.threads > 0 && this.threads + t > this.threadLimit() + (interactive ? RESERVE_THREADS : 0)) return 'resources'
    const m = w.memMB ?? 0
    if (m && this.memMB > 0 && this.memMB + m > this.memLimit() + (interactive ? RESERVE_MEM_MB : 0)) return 'resources'
    if (w.gpu) {
      const used = this.gpu.get(w.gpu) ?? { sessions: 0, memMB: 0 }
      if (used.sessions >= (SESSIONS[w.gpu.split(':')[0]] ?? 2)) return 'resources'
      const cap = this.gpuMemCap.get(w.gpu) ?? 1024
      if (used.sessions > 0 && used.memMB + (w.gpuMemMB ?? 0) > cap) return 'resources'
    }
    return 'ok'
  }

  private take(w: Want, sign: 1 | -1): void {
    this.lanes[w.lane] += sign
    this.threads += sign * (w.threads ?? 0)
    this.memMB += sign * (w.memMB ?? 0)
    if (w.gpu) {
      const used = this.gpu.get(w.gpu) ?? { sessions: 0, memMB: 0 }
      used.sessions += sign
      used.memMB += sign * (w.gpuMemMB ?? 0)
      this.gpu.set(w.gpu, used)
    }
  }

  private dispatch(): void {
    this.queue.sort((a, b) => RANK[a.want.priority] - RANK[b.want.priority] || a.seq - b.seq)
    // While higher-priority work waits for threads or memory, lower-priority work doesn't take them.
    let blockBelow = Infinity
    for (const w of [...this.queue]) {
      const rank = RANK[w.want.priority]
      if (rank > blockBelow) continue
      const verdict = this.fits(w.want)
      if (verdict === 'ok') {
        this.queue.splice(this.queue.indexOf(w), 1)
        this.take(w.want, 1)
        w.start()
      } else if (verdict === 'resources' && rank < RANK.background) {
        blockBelow = Math.min(blockBelow, rank)
      }
    }
  }

  async run<T>(want: Want, fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) throw new Error('cancelled')
    await new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        want,
        seq: this.seq++,
        start: () => {
          signal?.removeEventListener('abort', onAbort)
          resolve()
        }
      }
      const onAbort = (): void => {
        const i = this.queue.indexOf(waiter)
        if (i >= 0) this.queue.splice(i, 1)
        reject(new Error('cancelled'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      this.queue.push(waiter)
      this.dispatch()
    })
    try {
      return await fn()
    } finally {
      this.take(want, -1)
      this.dispatch()
    }
  }

  snapshot(): { threads: number; threadLimit: number; memMB: number; memLimit: number; running: { label: string; count: number }[]; queued: number; gpuSessions: Record<string, number> } {
    return {
      threads: this.threads,
      threadLimit: this.threadLimit(),
      memMB: this.memMB,
      memLimit: this.memLimit(),
      running: (Object.keys(this.lanes) as Lane[]).filter((l) => this.lanes[l] > 0).map((l) => ({ label: LANE_LABELS[l], count: this.lanes[l] })),
      queued: this.queue.length,
      gpuSessions: Object.fromEntries([...this.gpu].map(([k, v]) => [k, v.sessions]))
    }
  }

  get processes(): number {
    return Object.values(this.lanes).reduce((a, b) => a + b, 0)
  }
}

export const scheduler = new Scheduler()
