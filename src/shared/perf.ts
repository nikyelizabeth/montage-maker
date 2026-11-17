/** Performance modes, hardware detection results and the resource budget derived from them. */

import type { FormatTest } from './exportFormats'

export type PerfMode = 'auto' | 'balanced' | 'max' | 'custom'
export type OutputQuality = 'high' | 'standard' | 'small'
import type { EncoderKind, HwEncoderKind } from './codecBackends'
export type { EncoderKind, HwEncoderKind } from './codecBackends'
export type DecoderKind = 'cuda' | 'd3d11va' | 'dxva2' | 'qsv'

export interface PerformanceSettings {
  mode: PerfMode
  /** Custom only: 'auto', 'cpu', or the id of a verified encoder test such as 'nvenc:0'. */
  encoder: string
  /** Custom only: also encode the many short clip segments of a montage on the hardware encoder. */
  hardwareSegments: boolean
  /** Custom only: files (or montage clips) worked on at the same time. */
  maxJobs: number
  /** Custom only: CPU threads that background work may use. */
  cpuThreads: number
  /** Custom only: file reads and thumbnails at the same time while browsing. */
  scanConcurrency: number
  /** Custom only: memory for previews, decoding and encoding, in MB. */
  memoryMB: number
}

export const DEFAULT_PERFORMANCE: PerformanceSettings = {
  mode: 'auto',
  encoder: 'auto',
  hardwareSegments: false,
  maxJobs: 2,
  cpuThreads: 4,
  scanConcurrency: 4,
  memoryMB: 2048
}

export const MODE_LABELS: Record<PerfMode, { label: string; hint: string }> = {
  auto: {
    label: 'Auto (recommended)',
    hint: 'Picks safe settings for this computer and uses a verified hardware encoder where it helps. Keeps the app responsive.'
  },
  balanced: {
    label: 'Balanced',
    hint: 'Leaves about a quarter of the processor and half of the free memory for you and other programs.'
  },
  max: {
    label: 'Maximum performance',
    hint: 'Uses nearly all of the processor and more memory so jobs finish sooner. Other programs may feel slower meanwhile.'
  },
  custom: { label: 'Custom', hint: 'Choose the encoder and limits yourself.' }
}

// ---------- hardware ----------

export type GpuVendor = 'nvidia' | 'intel' | 'amd' | 'microsoft' | 'other'

export interface GpuInfo {
  index: number
  name: string
  vendor: GpuVendor
  /** PCI ids such as 10DE / 2704, when Windows reports them. */
  vendorId: string | null
  deviceId: string | null
  driverVersion: string | null
  /** Dedicated video memory; null when it can't be read reliably. */
  memoryBytes: number | null
  integrated: boolean
  status: 'ok' | 'no-driver' | 'error'
  statusText?: string
  /** Added by a test-only setting; not real hardware. */
  simulated?: boolean
}

export interface CodecTest {
  /** e.g. 'nvenc:0', 'qsv:1', 'amf:0', 'dec-cuda:0', 'dec-d3d11va:0'. */
  id: string
  role: 'encode' | 'decode'
  kind: HwEncoderKind | DecoderKind
  label: string
  /** GpuInfo.index this test ran on, when known. */
  gpu: number | null
  /** Device number passed to FFmpeg. */
  device: number
  ok: boolean
  reason?: string
  note?: string
  ms?: number
}

export interface HardwareInfo {
  cpuModel: string
  logicalCores: number
  totalRamBytes: number
  freeRamBytes: number
  gpus: GpuInfo[]
  ffmpegVersion: string
  tests: CodecTest[]
  state: 'detecting' | 'testing' | 'ready'
  testedAt: number | null
  fromCache: boolean
  /** Why the graphics list couldn't be read (the app still works, on the CPU). */
  gpuQueryError?: string
  nvidiaSmi: boolean
  /** Set when a test-only environment variable changes detection. */
  testMode?: string
  /** Export formats checked with a test encode per encoder (after the encoder tests). */
  formatTests?: FormatTest[]
  formatsTesting?: boolean
}

export const ENCODER_LABELS: Record<EncoderKind, string> = {
  x264: 'CPU (x264)',
  mf: 'Windows encoder',
  nvenc: 'NVIDIA NVENC',
  qsv: 'Intel Quick Sync',
  amf: 'AMD AMF'
}

/** Paths implemented but never run on real hardware during development. */
export const UNTESTED_ENCODERS: HwEncoderKind[] = ['qsv', 'amf']

export interface EncoderRef {
  kind: EncoderKind
  /** CodecTest id of the verified hardware encoder, null for the CPU. */
  testId: string | null
  device: number
  gpuName: string | null
}

export const CPU_ENCODER: EncoderRef = { kind: 'x264', testId: null, device: 0, gpuName: null }

export function encoderLabel(e: EncoderRef): string {
  return e.kind === 'x264' ? ENCODER_LABELS.x264 : `${ENCODER_LABELS[e.kind]}${e.gpuName ? ` on ${e.gpuName}` : ''}`
}

/** Short form for summary / estimate rows: drops the " on DEVICE" tail. Full label stays in Estimate details. */
export function shortEncoderLabel(label: string): string {
  const cut = label.search(/ on /)
  return cut > 0 ? label.slice(0, cut) : label
}

// ---------- budget ----------

/** What a mode resolves to on this computer. Jobs store a copy when they are queued. */
export interface Budget {
  mode: PerfMode
  /** Conversions running at the same time. */
  workers: number
  /** Montage clip segments encoded at the same time. */
  segmentWorkers: number
  /** CPU thread tokens shared by all background work. */
  threads: number
  threadsPerWorker: number
  threadsPerSegment: number
  composeThreads: number
  /** Metadata reads (ffprobe / image headers) at the same time. */
  scan: number
  thumbs: number
  heicWorkers: number
  memoryMB: number
  /** Final montage encode and video conversions. */
  encoder: EncoderRef
  /** The many short clip segments of a montage. */
  segmentEncoder: EncoderRef
  /** Decode and scale long high-resolution conversions on the GPU (verified decoder only). */
  hwDecode: boolean
  /**
   * Conversions shorter than this many seconds are encoded on the CPU: a hardware encoder's start-up
   * cost outweighs its speed on short clips. 0 means every file uses `encoder`. Missing in older plans.
   */
  hwMinSeconds?: number
  notes: string[]
}

export interface WorkloadHint {
  /** Roughly how many units (files or segments) the job has. */
  units: number
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(n)))

const ENCODER_PREFERENCE: HwEncoderKind[] = ['nvenc', 'amf', 'qsv']

/** Automatic modes encode shorter videos on the CPU; see Budget.hwMinSeconds. */
export const HW_MIN_SECONDS = 10

/** Verified hardware encoders, best first (discrete GPUs before integrated ones). */
export function verifiedEncoders(hw: HardwareInfo | null): CodecTest[] {
  if (!hw) return []
  const gpu = (t: CodecTest): GpuInfo | undefined => hw.gpus.find((g) => g.index === t.gpu)
  return hw.tests
    .filter((t) => t.role === 'encode' && t.ok)
    .sort((a, b) => {
      const ia = gpu(a)?.integrated ? 1 : 0
      const ib = gpu(b)?.integrated ? 1 : 0
      if (ia !== ib) return ia - ib
      return ENCODER_PREFERENCE.indexOf(a.kind as HwEncoderKind) - ENCODER_PREFERENCE.indexOf(b.kind as HwEncoderKind) || a.device - b.device
    })
}

export function refFromTest(hw: HardwareInfo, t: CodecTest): EncoderRef {
  return { kind: t.kind as HwEncoderKind, testId: t.id, device: t.device, gpuName: hw.gpus.find((g) => g.index === t.gpu)?.name ?? null }
}

/**
 * Turns a mode into concrete limits for this computer. Pure, so the settings dialog can preview it.
 * `blocked` lists encoder test ids that failed during this session.
 */
export function resolveBudget(
  perf: PerformanceSettings,
  hw: HardwareInfo | null,
  freeRamBytes: number,
  workload?: WorkloadHint,
  blocked: string[] = [],
  /** Encoder test id a stored benchmark found worthwhile for clip preparation (Auto only). */
  benchSegments: string | null = null
): Budget {
  const cores = Math.max(1, hw?.logicalCores ?? 4)
  const freeMB = Math.max(256, freeRamBytes / 1048576)
  const totalMB = Math.max(512, (hw?.totalRamBytes ?? freeRamBytes) / 1048576)
  const notes: string[] = []
  const mode = perf.mode

  // Processor: Balanced leaves a quarter (at least 2 threads) free; Maximum leaves 2 for the interface.
  const balancedThreads = Math.max(1, cores - Math.max(2, Math.round(cores * 0.25)))
  const maxThreads = Math.max(1, cores - 2)
  const big = (workload?.units ?? 0) >= 200 && cores >= 8 && freeMB >= 6144

  let threads: number
  let workers: number
  let segmentWorkers: number
  let memoryMB: number
  let scan: number
  if (mode === 'custom') {
    threads = clamp(perf.cpuThreads, 1, cores)
    workers = clamp(perf.maxJobs, 1, 16)
    segmentWorkers = workers
    memoryMB = clamp(perf.memoryMB, 256, totalMB * 0.9)
    scan = clamp(perf.scanConcurrency, 1, 16)
  } else {
    const max = mode === 'max'
    threads = max ? maxThreads : balancedThreads
    memoryMB = clamp(freeMB * (max ? 0.75 : 0.5), 512, totalMB * 0.8)
    scan = clamp(cores / (max ? 2 : 3), 2, max ? 8 : 6)
    const maxWorkers = clamp(cores / 4, 2, 6)
    const maxSegments = clamp(maxThreads / 3, 2, 8)
    if (max || (mode === 'auto' && big)) {
      workers = maxWorkers
      segmentWorkers = maxSegments
      if (mode === 'auto') notes.push('Large job on a computer with headroom: more files are worked on at once.')
    } else {
      workers = cores >= 8 ? 2 : 1
      segmentWorkers = Math.min(6, workers + 1)
    }
  }
  // Memory caps the number of heavy processes regardless of mode (about 300 MB each, conservatively).
  const memWorkers = Math.max(1, Math.floor(memoryMB / 300))
  if (workers > memWorkers || segmentWorkers > memWorkers) notes.push('Limited by available memory.')
  workers = Math.min(workers, memWorkers)
  segmentWorkers = Math.min(segmentWorkers, memWorkers)

  // Encoders.
  // Until every test has finished, everything stays on the CPU.
  const usable = hw?.state === 'ready' ? verifiedEncoders(hw).filter((t) => !blocked.includes(t.id)) : []
  let encoder = CPU_ENCODER
  if (hw && mode === 'custom' && perf.encoder !== 'auto') {
    if (perf.encoder !== 'cpu') {
      const t = usable.find((x) => x.id === perf.encoder)
      if (t) encoder = refFromTest(hw, t)
      else notes.push('The chosen hardware encoder is not available right now, so the CPU is used.')
    }
  } else if (hw && usable[0]) {
    encoder = refFromTest(hw, usable[0])
  }
  if (!hw || hw.state !== 'ready') notes.push('Hardware is still being checked; the CPU is used until then.')
  const fromBench = mode === 'auto' && !!encoder.testId && encoder.testId === benchSegments
  if (fromBench) notes.push('Your benchmark showed clip preparation was faster on this encoder at similar quality, so Auto uses it.')
  const segmentEncoder = encoder.kind !== 'x264' && ((mode === 'custom' && perf.hardwareSegments) || fromBench) ? encoder : CPU_ENCODER
  const hwDecode =
    encoder.kind === 'nvenc' &&
    !!hw?.tests.some((t) => t.ok && t.kind === 'cuda' && t.device === encoder.device)

  const threadsPerWorker = Math.max(1, Math.floor(threads / workers))
  const threadsPerSegment = Math.max(1, Math.floor(threads / segmentWorkers))
  const explicit = mode === 'custom' && perf.encoder !== 'auto'
  return {
    mode,
    hwMinSeconds: encoder.kind === 'x264' || explicit ? 0 : HW_MIN_SECONDS,
    workers,
    segmentWorkers,
    threads,
    threadsPerWorker,
    threadsPerSegment,
    composeThreads: Math.max(1, Math.min(16, threads)),
    scan,
    thumbs: Math.max(2, Math.ceil(scan / 2)),
    heicWorkers: clamp(Math.min(threads / 4, memoryMB / 600), 1, 3),
    memoryMB,
    encoder,
    segmentEncoder,
    hwDecode,
    notes
  }
}

/** One line per stage, e.g. "Clips: CPU (x264) · Final encode: NVIDIA NVENC on RTX 4080". */
export function stageLabel(b: Pick<Budget, 'encoder' | 'segmentEncoder' | 'hwMinSeconds'>, type: 'render' | 'convert'): string {
  if (type === 'convert') {
    const min = b.encoder.kind === 'x264' ? 0 : (b.hwMinSeconds ?? 0)
    return `Video encoding: ${encoderLabel(b.encoder)}${min ? ` (videos under ${min} s: ${ENCODER_LABELS.x264})` : ''}`
  }
  return `Clips: ${encoderLabel(b.segmentEncoder)} · Final encode: ${encoderLabel(b.encoder)}`
}

// ---------- quality ----------

export const QUALITY_LABELS: Record<OutputQuality, string> = {
  high: 'High (bigger files)',
  standard: 'Standard',
  small: 'Small files'
}

/** x264 CRF per level; also the converter's CPU fine-tune default. */
export const X264_CRF: Record<OutputQuality, number> = { high: 18, standard: 20, small: 23 }

/** Closest level for a converter CRF (presets saved before quality levels existed). */
export function qualityFromCrf(crf: number): OutputQuality {
  return crf <= 19 ? 'high' : crf <= 22 ? 'standard' : 'small'
}

// ---------- benchmark ----------

export interface BenchRun {
  encoder: EncoderRef
  ok: boolean
  error?: string
  montage?: {
    /** Preparing the clip segments (encoded with this run's encoder). */
    segmentsMs: number
    /** Joining each panel's segments and mixing audio. */
    stitchMs: number
    /** Laying the panels out with the frames discarded: composition without any encoding. */
    composeOnlyMs: number
    /** Composition plus encoding of the finished video. */
    finalMs: number
    frames: number
    sizeBytes: number
    /** Against a lossless composite of the first 20 s; null if it couldn't be measured. */
    ssim: number | null
  }
  conversion?: { ms: number; frames: number; sizeBytes: number; ssim: number | null; gpuDecode: boolean }
}

export interface BenchmarkResult {
  at: number
  /** Identifies the hardware it ran on; results are ignored after a GPU or driver change. */
  hardwareKey: string
  machine: string
  workload: string
  quality: OutputQuality
  runs: BenchRun[]
  summary: string[]
  /** Hardware encoder that prepared clips clearly faster at similar quality, if any. */
  segmentEncoderId: string | null
}

export interface BenchProgress {
  running: boolean
  step: string
  fraction: number
}

/** Detected hardware plus what the current settings resolve to on it. */
export interface PerfSnapshot {
  hardware: HardwareInfo
  budget: Budget
}

export function hardwareKey(hw: HardwareInfo): string {
  return [hw.ffmpegVersion, ...hw.gpus.map((g) => `${g.name}|${g.driverVersion ?? ''}`)].join(';')
}

/** Live usage shown while jobs run; null means it can't be measured accurately here. */
export interface PerfStatus {
  cpuPercent: number | null
  appMemoryMB: number
  processes: number
  threadsInUse: number
  threadBudget: number
  running: { label: string; count: number }[]
  gpu: { name: string; utilization: number | null; encoder: number | null; sessions: number | null; memoryUsedMB: number | null } | null
  gpuNote: string | null
  blocked: { id: string; label: string; reason: string }[]
}
