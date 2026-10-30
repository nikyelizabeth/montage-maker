import type { ConvertSettings } from './convert'
import type { ExportRequest, PanelFile } from './exportFormats'
import type { Budget } from './perf'
import type { MediaKind, Project, RenderProgress } from './types'

/** Shared by both job types: how the job runs, fixed when it is queued. */
interface JobPerf {
  /** Encoders and limits snapshot. Jobs saved by older versions have none and run on the CPU as before. */
  plan?: Budget
  /** Shown when part of the job switched to the CPU, with the reason. */
  fallback?: string
  /** Set when the planned hardware encoder is unavailable on resume; the job waits for the user. */
  needsCpu?: string
  /** Things worth checking in the result (e.g. the sound clips). */
  warnings?: string[]
}

export type JobStatus = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled'
export type UnitStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

export interface ConvertUnit {
  src: string
  kind: MediaKind
  duration: number | null
  hasAudio?: boolean
  /** Final output path (reserved when the job is created so names never collide). */
  out: string
  status: UnitStatus
  /** Short reason for a failure or skip. */
  error?: string
  /** e.g. "copied unchanged (already small enough)". */
  note?: string
  /** Hash of source size/mtime + settings when done; work is reused only if it still matches. */
  sig?: string
  /** Source width × height when known, for memory estimates. */
  pixels?: number
}

export interface ConvertJob extends JobPerf {
  id: string
  type: 'convert'
  title: string
  status: JobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  /** Shown after a restart: the file that was in progress restarts from the beginning. */
  interrupted?: boolean
  settings: ConvertSettings
  destRoot: string
  units: ConvertUnit[]
}

export interface RenderBatch {
  index: number
  status: UnitStatus
  out?: string
  error?: string
  /** Per-panel exports: which panel this file holds and what goes into it. */
  panel?: PanelFile
}

export interface RenderJob extends JobPerf {
  id: string
  type: 'render'
  title: string
  status: JobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  interrupted?: boolean
  project: Project
  outputDir: string
  batches: RenderBatch[]
  /** Inputs the user chose to leave out because they were missing or unreadable. */
  skippedInputs: string[]
  /** Jobs from the Export dialog; older jobs have none and export the full montage as before. */
  export?: ExportRequest
  /** Encoder of the last final encode, e.g. "CPU (x265)". */
  finalEncoder?: string
}

export type Job = ConvertJob | RenderJob

/** What the UI receives: counts only, never the full unit list or project. */
export interface JobSummary {
  id: string
  type: Job['type']
  title: string
  status: JobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  interrupted?: boolean
  total: number
  done: number
  failed: number
  skipped: number
  running: number
  /** Seconds, once enough work is done to estimate. */
  eta: number | null
  destRoot?: string
  outputs: string[]
  render?: RenderProgress
  /** e.g. "Clips: CPU (x264) · Final encode: NVIDIA NVENC on RTX 4080". */
  stages?: string
  /** Files or clips worked on at once for this job. */
  workers?: number
  fallback?: string
  needsCpu?: string
  warnings?: string[]
}

export interface JobProblem {
  src: string
  status: UnitStatus
  error?: string
  note?: string
  out?: string
}

export interface ConvertRequestItem {
  path: string
  root?: string
  kind: MediaKind
  naturalDuration: number | null
  hasAudio?: boolean
  size?: number
  width: number
  height: number
}

export interface RenderCheck {
  missing: string[]
  /** Exists but can't be read as media. */
  corrupt: string[]
  spaceError: string | null
}
