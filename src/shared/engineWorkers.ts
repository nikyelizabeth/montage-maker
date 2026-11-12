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
 * regression versus one thread. Explicit counts take effect now.
 */
export const AUTO_MULTICORE_ENABLED = false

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

/** Threads to ask the service for. An explicit count never exceeds logical cores - 1 (the audio thread needs one). */
export function resolveEngineWorkers(setting: EngineWorkersSetting, cpu: { logical: number; physical: number }, bufferFrames: number, autoEnabled = AUTO_MULTICORE_ENABLED): number {
  if (setting === 'auto') return autoEnabled ? autoEngineWorkers(cpu.logical, cpu.physical, bufferFrames) : 0
  const most = Math.max(0, Math.min(MAX_ENGINE_WORKERS, Math.floor(cpu.logical) - 1))
  return Math.max(0, Math.min(Math.floor(setting), most))
}
