import type { ConvertKind, ConvertSettings } from './convert'
import type { Basis, DeliverableVariant, ExportEstimate, Range, StageId } from './estimate'
import type { ExportRequest, PanelFile } from './exportFormats'
import type { Budget } from './perf'
import type { SplitSettings, SplitSource } from './split'
import type { Project, RenderProgress } from './types'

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
  /** Paused because a protected folder it reads was locked; resumes only once that folder is unlocked. */
  lockPaused?: boolean
}

/**
 * Where a job's finished files go in the Library, chosen when it is queued. The files are added once
 * the job's work is done (encrypted copies for protected folders, checked before anything is removed).
 */
export interface LibraryOutput {
  folderId: string | null
  /** The area that folder stored into when queued (null = unencrypted). */
  domain: string | null
  /** Also a normal file in the output folder. Otherwise made in a temporary folder and removed once the Library has it. */
  keepFile: boolean
  /** Outputs the Library has (a resumed job doesn't make them again). */
  delivered?: string[]
  /** Output file → what projects use for it (the file, or the Library item's reference). */
  refs?: Record<string, string>
  /** The temporary folder the outputs are made in when no normal file is kept. */
  temp?: string
  /** Opaque key of an in-memory provenance record (downloads); lost on restart, never an address. */
  sourceKey?: string
  /** The sanitised page record, saved with the job only for an unencrypted destination so it survives a restart (see `persistableSource`). */
  source?: { page: string; title?: string; at: string }
}

/** Shared by all job types: where the outputs go besides the output folder. */
interface JobOutput {
  /** null: not added to the Library. Absent on exports queued before Library destinations existed. */
  library?: LibraryOutput | null
  /** When the job was moved to the Jobs tab's Archive (absent: in the main list). */
  archivedAt?: number
  /** When its output files were moved to the Recycle Bin (or out of the Library) from the Jobs tab. */
  outputsDeletedAt?: number
}

export type JobStatus = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled'
export type UnitStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

export interface ConvertUnit {
  src: string
  kind: ConvertKind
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

export interface ConvertJob extends JobPerf, JobOutput {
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
  /** Equal-part exports: every part's file and frames [f0, f1) of the montage (`out` is the first part's file). */
  parts?: RenderPart[]
  /**
   * More versions of the same picture (3514nbb), made with the main file `out`. The batch is done when the main
   * file and every version are; `mainDone` lets a resumed job make only the unfinished versions.
   */
  versions?: RenderVersion[]
  mainDone?: boolean
}

export interface RenderVersion {
  out: string
  variant: DeliverableVariant
  status: 'pending' | 'done'
}

export interface RenderPart {
  out: string
  f0: number
  f1: number
  status: 'pending' | 'done'
}

/** Every file a render batch writes. */
export const batchOutputs = (b: Pick<RenderBatch, 'out' | 'parts' | 'versions'>): string[] =>
  b.parts ? b.parts.map((p) => p.out) : b.out ? [b.out, ...(b.versions ?? []).map((v) => v.out)] : []

/** The files of a render batch that are finished now (parts and versions count one by one). */
export const batchDoneFiles = (b: Pick<RenderBatch, 'out' | 'parts' | 'versions' | 'status' | 'mainDone'>): string[] =>
  b.parts
    ? b.parts.filter((p) => p.status === 'done').map((p) => p.out)
    : !b.out
      ? []
      : b.status === 'done'
        ? batchOutputs(b)
        : [...(b.mainDone ? [b.out] : []), ...(b.versions ?? []).filter((v) => v.status === 'done').map((v) => v.out)]

/** The one batch of an export with versions: `files` are the main file then one per version, in order (3514nbb). */
export function versionsBatch(files: readonly string[], versions: readonly DeliverableVariant[]): { index: number; out: string; versions: RenderVersion[] } {
  if (files.length !== versions.length + 1) throw new Error('Each version needs its own file name.')
  return { index: 0, out: files[0], versions: versions.map((variant, i) => ({ out: files[i + 1], variant, status: 'pending' })) }
}

/**
 * What a (resumed) run of a batch with versions makes: `left` the unfinished versions, `skipMain` when the main
 * file is finished, `finished` when nothing is left (stopped after the last version was named).
 */
export function versionsResume(b: Pick<RenderBatch, 'versions' | 'mainDone'>): { left: RenderVersion[]; skipMain: boolean; finished: boolean } {
  const left = (b.versions ?? []).filter((v) => v.status !== 'done')
  const skipMain = !!b.mainDone && left.length > 0
  return { left, skipMain, finished: !!b.versions?.length && !!b.mainDone && !left.length }
}

/** The files a render batch has still to write. */
export const batchPendingFiles = (b: Pick<RenderBatch, 'out' | 'parts' | 'versions' | 'status' | 'mainDone'>): string[] => {
  if (b.status === 'done') return []
  const done = new Set(batchDoneFiles(b))
  return batchOutputs(b).filter((f) => !done.has(f))
}

export interface RenderJob extends JobPerf, JobOutput {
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
  /** What the estimate said when the job was queued (numbers only), and what was measured. */
  estimate?: JobEstimate
  measured?: JobMeasurement[]
  /** Stopped at a safe point because a drive it writes to ran low. */
  spacePaused?: boolean
  /**
   * Id of the project's own password. The saved record then holds only a stand-in project (render
   * settings) and `sealed`: the real project and skipped inputs under that project's key.
   */
  protectedBy?: string
  sealed?: string
  /** The saved project file this export came from, so protecting that file can seal it too (kept inside `sealed`). */
  projectFile?: string
}

export interface JobEstimate {
  time: Range
  size: Range
  peak: Range
  basis: Basis
  batches: { time: Range; size: Range; stages: { stage: StageId; mid: number }[] }[]
  /** Per drive (by name): peak extra space and free space when queued. */
  volumes: { name: string; need: Range; free: number | null }[]
}

export interface JobMeasurement {
  batch: number
  ms: Partial<Record<StageId, number>>
  totalMs: number
  outputBytes: number
  segmentBytes: number
  compositeBytes: number
  workBytes: number
  /** Free space per drive (by name) at the start and the lowest seen while this video rendered. */
  freeStart: Record<string, number | null>
  freeLow: Record<string, number | null>
}

/** One piece of a Split / Trim job: seconds of the source asked for, and where the cut really lands. */
export interface SplitUnit {
  out: string
  start: number
  end: number
  at: number
  to: number
  status: UnitStatus
  error?: string
  /** Video frames (or sound seconds) found in the finished piece. */
  frames?: number
  seconds?: number
}

export interface SplitJob extends JobPerf, JobOutput {
  id: string
  type: 'split'
  title: string
  status: JobStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  interrupted?: boolean
  source: SplitSource
  settings: SplitSettings
  /** What runs: copying or re-encoding (may differ from the choice, with the reason shown when queued). */
  copy: boolean
  /** Re-encoding: the encoder's label, e.g. "CPU (x264)". */
  encoder?: string
  destRoot: string
  units: SplitUnit[]
  estimate?: { time: Range; size: Range }
  /** The estimate's built-in seconds (before measurements), compared with the real time to learn. */
  builtIn?: number
  spacePaused?: boolean
}

export type Job = ConvertJob | RenderJob | SplitJob

/** What the UI receives: counts only, never the full unit list or project. */
/** An extraction (D7): one entry for downloading, converting, validating and saving the picked media. */
export interface ExtractProgress {
  stage: 'waiting' | 'downloading' | 'converting' | 'validating' | 'saving'
  /** Bytes received and the total announced (null: unknown). */
  bytes: number
  totalBytes: number | null
  /** Convert-and-keep or download only. */
  convert: boolean
  /** Where the results go, in words, with their protection. */
  destination: string
  items: { name: string; status: UnitStatus | 'paused'; stage: string; bytes: number; totalBytes: number | null; note?: string; error?: string; tried?: string[]; enhancedMayHelp?: boolean }[]
  /** The extraction mode the job runs in. */
  compat?: 'standard' | 'enhanced'
}

export interface JobSummary {
  id: string
  type: Job['type'] | 'extract' | 'audio-render' | 'library-combine' | 'live-schedule' | 'image-sync' | 'image-merge'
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
  lockPaused?: boolean
  /** Render jobs: time before it starts, its processing time and when it should finish. */
  timing?: { waiting: Range | null; processing: Range | null; finishAt: number | null }
  estimate?: JobEstimate
  measured?: JobMeasurement[]
  /** Paused because a drive ran low; the output folder can be changed before resuming. */
  spacePaused?: boolean
  /** Split / Trim jobs: pieces are copied (true) or re-encoded. */
  copy?: boolean
  /** The Library destination (the folder's name is looked up in the window, only while it's unlocked). */
  library?: { folderId: string | null; domain: string | null; keepFile: boolean; delivered: number }
  archivedAt?: number
  outputsDeletedAt?: number
  /** An export of a project with its own password, which is locked now. */
  projectLocked?: boolean
  extract?: ExtractProgress
}

/**
 * Whole percent (0-100) a job has completed, or null when it is not known. Render jobs use their
 * measured fraction, extractions their byte counts, everything else finished units over total units.
 * Never invents a number: no total means null.
 */
export function jobPercent(job: Pick<JobSummary, 'type' | 'total' | 'done' | 'skipped' | 'render' | 'extract'>): number | null {
  const clamp = (f: number): number => Math.max(0, Math.min(100, Math.round(f * 100)))
  if (job.type === 'render' && job.render && Number.isFinite(job.render.fraction)) return clamp(job.render.fraction)
  if (job.type === 'extract') {
    const e = job.extract
    return e && e.totalBytes && e.totalBytes > 0 && Number.isFinite(e.bytes) ? clamp(e.bytes / e.totalBytes) : null
  }
  if (job.type === 'render') return null
  return job.total > 0 ? clamp((job.done + job.skipped) / job.total) : null
}

/** What the window asks for when queueing; the main process works out the area and checks it. */
export interface LibraryOutputChoice {
  folderId: string | null
  keepFile: boolean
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
  kind: ConvertKind
  naturalDuration: number | null
  hasAudio?: boolean
  size?: number
  width: number
  height: number
}

export type EstimateReply = { token: number } & ({ estimate: ExportEstimate } | { stale: true } | { error: string })

/** A measured sample: the montage seconds it covered and how long it took. */
export type SampleReply = { sample: { seconds: number; tookMs: number; segments: { fresh: number; cached: number } } } | { cancelled: true } | { error: string }

export interface RenderCheck {
  missing: string[]
  /** Exists but can't be read as media. */
  corrupt: string[]
  spaceError: string | null
}
