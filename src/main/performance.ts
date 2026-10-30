import { app } from 'electron'
import { spawn } from 'node:child_process'
import os from 'node:os'
import { blockedEncoders, onBlockedChange } from './encoders'
import { getHardware, onHardwareChange } from './hardware'
import { applyImageBudget } from './images'
import { scheduler } from './scheduler'
import {
  DEFAULT_PERFORMANCE,
  resolveBudget,
  type Budget,
  type EncoderRef,
  type HardwareInfo,
  type PerformanceSettings,
  type PerfStatus,
  type WorkloadHint
} from '../shared/perf'

let perf: PerformanceSettings = { ...DEFAULT_PERFORMANCE }
let benchSegments: string | null = null
let budget: Budget = resolve()
const listeners = new Set<(b: Budget, h: HardwareInfo) => void>()

function resolve(p = perf, workload?: WorkloadHint): Budget {
  return resolveBudget(p, getHardware(), os.freemem(), workload, blockedEncoders().map((b) => b.id), benchSegments)
}

/** The only thing Auto takes from a stored benchmark: whether clip preparation is worth doing on hardware. */
export function setBenchmarkHint(segmentEncoderId: string | null): void {
  if (segmentEncoderId === benchSegments) return
  benchSegments = segmentEncoderId
  apply()
}

function apply(): void {
  budget = resolve()
  const hw = getHardware()
  scheduler.configure(budget)
  scheduler.configureGpus(hw)
  applyImageBudget(budget)
  for (const cb of listeners) cb(budget, hw)
}

onHardwareChange(() => apply())
onBlockedChange(() => apply())

export function setPerformance(p: PerformanceSettings): void {
  perf = { ...DEFAULT_PERFORMANCE, ...p }
  apply()
}

export const currentBudget = (): Budget => budget
/** The budget a new job is queued with (and keeps, even if settings change later). */
export const budgetFor = (workload?: WorkloadHint): Budget => resolve(perf, workload)
/** What a not-yet-saved setting would resolve to, for the settings dialog. */
export const previewBudget = (p: PerformanceSettings): Budget => resolve({ ...DEFAULT_PERFORMANCE, ...p })

export function onPerfChange(cb: (b: Budget, h: HardwareInfo) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

// ---------- live status ----------

let lastCpu: { idle: number; total: number } | null = null
function cpuPercent(): number | null {
  const now = os.cpus().reduce(
    (a, c) => {
      const t = c.times
      a.idle += t.idle
      a.total += t.user + t.nice + t.sys + t.idle + t.irq
      return a
    },
    { idle: 0, total: 0 }
  )
  const prev = lastCpu
  lastCpu = now
  if (!prev || now.total <= prev.total) return null
  return Math.round(100 * (1 - (now.idle - prev.idle) / (now.total - prev.total)))
}

interface SmiRow {
  name: string
  utilization: number | null
  encoder: number | null
  sessions: number | null
  memoryUsedMB: number | null
}
let smiCache: { at: number; rows: SmiRow[] } | null = null

function querySmi(): Promise<SmiRow[]> {
  if (smiCache && Date.now() - smiCache.at < 1500) return Promise.resolve(smiCache.rows)
  return new Promise((resolve) => {
    let out = ''
    const proc = spawn(
      'nvidia-smi',
      ['--query-gpu=name,utilization.gpu,utilization.encoder,encoder.stats.sessionCount,memory.used', '--format=csv,noheader,nounits'],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
    )
    const timer = setTimeout(() => proc.kill(), 4000)
    proc.stdout.on('data', (c: Buffer) => (out += c.toString()))
    proc.on('error', () => resolve([]))
    proc.on('close', () => {
      clearTimeout(timer)
      const num = (s: string | undefined): number | null => (s && isFinite(Number(s)) ? Number(s) : null)
      const rows = out
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((l) => {
          const [name, util, enc, sessions, mem] = l.split(',').map((x) => x.trim())
          return { name, utilization: num(util), encoder: num(enc), sessions: num(sessions), memoryUsedMB: num(mem) }
        })
      smiCache = { at: Date.now(), rows }
      resolve(rows)
    })
  })
}

/** Usage while jobs run. Only values that can be measured accurately are reported. */
export async function perfStatus(activeEncoders: EncoderRef[]): Promise<PerfStatus> {
  const snap = scheduler.snapshot()
  const appMemoryMB = Math.round(app.getAppMetrics().reduce((n, m) => n + m.memory.workingSetSize, 0) / 1024)
  const hw = getHardware()
  const gpuEnc = activeEncoders.find((e) => e.kind !== 'x264')
  let gpu: PerfStatus['gpu'] = null
  let gpuNote: string | null = null
  if (!gpuEnc) gpuNote = 'No hardware encoder in use.'
  else if (gpuEnc.kind === 'nvenc' && hw.nvidiaSmi) {
    const rows = await querySmi()
    const row = rows.find((r) => r.name === gpuEnc.gpuName) ?? rows[0]
    if (row) gpu = row
    else gpuNote = 'GPU usage could not be read.'
  } else {
    gpuNote = `GPU usage isn't measurable for ${gpuEnc.gpuName ?? 'this GPU'} in this app.`
  }
  return {
    cpuPercent: cpuPercent(),
    appMemoryMB,
    processes: scheduler.processes,
    threadsInUse: snap.threads,
    threadBudget: snap.threadLimit,
    running: snap.running,
    gpu,
    gpuNote,
    blocked: blockedEncoders().map((b) => ({ ...b, label: hw.tests.find((t) => t.id === b.id)?.label ?? b.id }))
  }
}
