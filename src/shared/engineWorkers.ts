/**
 * DAW-MC2: how many graph worker threads the audio service runs besides the audio thread (multicore mixer graph,
 * docs/spec/2026-11-11-multicore-audio-graph.md). Pure: main resolves the saved setting with the machine's core counts and the
 * device buffer, then sends `setEngineWorkers` before every device open. Output is bit-identical for every count.
 */
import { MAX_ENGINE_WORKERS } from './audioProtocol'

/** 'auto' (default) or an explicit count, 0 = single thread. */
export type EngineWorkersSetting = 'auto' | number
export const DEFAULT_ENGINE_WORKERS: EngineWorkersSetting = 'auto'

/**
 * DAW-MC1 condition: "auto" stays single-threaded (dark) until a QUIET-PC `bench:mc` + soak at 64/128 frames shows no p99
 * regression versus one thread. Met 2026-11-11 (DAW-MC2b, planning/reports/DAW-MC2b.md, 20 logical cores): bench p99 64 frames
 * 801.7 -> 265.4 us at 4 workers, 128 frames 1339.9 -> 474.5 us at 4; soak 64 tracks 60 s, 0 misses at 0 and auto, cpu peak
 * 69.0 -> 32.5 % (64 frames, 4 workers) and 64.5 -> 43.1 % (128 frames, 8 workers).
 */
export const AUTO_MULTICORE_ENABLED = true

export function normalizeEngineWorkers(v: unknown): EngineWorkersSetting | null {
  if (v === 'auto') return 'auto'
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_ENGINE_WORKERS ? v : null
}

/** The DAW-MC1 auto rule: none below 4 logical cores; min(physical - 1, 4) at <= 64 frames (scaling stopped at 4), else min(physical - 1, 8). */
export function autoEngineWorkers(logicalCores: number, physicalCores: number, bufferFrames: number): number {
  if (!(logicalCores >= 4) || !(physicalCores >= 2)) return 0
  const cap = bufferFrames <= 64 ? 4 : 8
  return Math.max(0, Math.min(Math.floor(physicalCores) - 1, cap, MAX_ENGINE_WORKERS))
}

/**
 * DAW-MC2b: choices for Settings > Audio "Processing threads". The UI counts threads including the audio thread, so a stored
 * worker count `w` shows as `w + 1` ("1 (single)" = 0 workers). Offers 1..(logical cores - 1) threads, capped by the protocol;
 * a saved value outside that range (another machine) is still listed so it is never silently replaced.
 */
export function engineWorkerChoices(logicalCores: number, saved: EngineWorkersSetting = 'auto'): Array<{ value: string; label: string }> {
  const cores = Number.isFinite(logicalCores) ? Math.floor(logicalCores) : 0
  const most = Math.max(0, Math.min(MAX_ENGINE_WORKERS, cores - 2))
  const out = [{ value: 'auto', label: 'Auto (recommended)' }]
  for (let w = 0; w <= most; w++) out.push({ value: String(w), label: w === 0 ? '1 (single)' : String(w + 1) })
  if (typeof saved === 'number' && saved > most) out.push({ value: String(saved), label: String(saved + 1) })
  return out
}

/** Parses a choice value back to the stored setting (null = not a valid choice). */
export function engineWorkersFromChoice(value: string): EngineWorkersSetting | null {
  return value === 'auto' ? 'auto' : normalizeEngineWorkers(/^\d+$/.test(value) ? Number(value) : NaN)
}

/** Threads to ask the service for. An explicit count never exceeds logical cores - 1 (the audio thread needs one). */
export function resolveEngineWorkers(setting: EngineWorkersSetting, cpu: { logical: number; physical: number }, bufferFrames: number, autoEnabled = AUTO_MULTICORE_ENABLED): number {
  if (setting === 'auto') return autoEnabled ? autoEngineWorkers(cpu.logical, cpu.physical, bufferFrames) : 0
  const most = Math.max(0, Math.min(MAX_ENGINE_WORKERS, Math.floor(cpu.logical) - 1))
  return Math.max(0, Math.min(Math.floor(setting), most))
}
