import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { convertOne, partPath, VIDEO_ENCODE_OPS, type ConvertContext } from './convert'
import { blockedEncoders, blockEncoder, isBlocked, shortReason } from './encoders'
import { hardwareReady } from './hardware'
import { CPU_COUNT } from './limits'
import { budgetFor } from './performance'
import { checkInputs, clearRenderCache, defaultExportName, outputName, partFile, pruneRenderCache, renderBatch, videoFrames } from './render'
import {
  driveOf,
  estimateFor,
  estimateSnapshot,
  recordStats,
  spaceProblem,
  sampleRef,
  workloadSpace,
  workloadTime,
  type ExportSnapshot,
  type QueueAhead,
  type SnapshotBatch
} from './estimate'
import { CRITICAL_FREE, remainingSeconds, smooth, type BatchWorkload, type ExportEstimate, type Range, type StageId } from '../shared/estimate'
import { scheduler } from './scheduler'
import { inDecoy, isEncrypted, isLocked } from './security'
import { readAppJson, renderCacheDir, updateWipeIndex, writeAppJson } from './storage'
import { checkSpace, freeBytes, markOutputDir, workRoot } from './work'
import { OPS, outputExt, planUnit, stamp, unitBytes, type ConvertSettings, type ConvertSource } from '../shared/convert'
import {
  cleanFileName,
  exportRange,
  exportSuffixes,
  formatOf,
  panelFilesProblem,
  exportOutputExt,
  j2kRequestProblem,
  panelProject,
  splitCount,
  variantProblem,
  versionsProblem,
  type ExportRequest,
  type ExportTargets
} from '../shared/exportFormats'
import { partsProblem, partSpans } from '../shared/parts'
import { generateArrangement, needsRegenerate } from '../shared/montage/generate'
import { normalizeProject } from '../shared/montage/migrate'
import { parseResolution } from '../shared/montage/layouts'
import {
  batchDoneFiles,
  batchOutputs,
  batchPendingFiles,
  versionsBatch,
  versionsResume,
  type ConvertJob,
  type ConvertRequestItem,
  type ConvertUnit,
  type Job,
  type JobEstimate,
  type JobMeasurement,
  type JobProblem,
  type JobStatus,
  type JobSummary,
  type LibraryOutput,
  type RenderBatch,
  type RenderJob,
  type SplitJob
} from '../shared/jobs'
import { CPU_ENCODER, encoderLabel, stageLabel, type Budget, type EncoderRef } from '../shared/perf'
import { estimateSplitJob, probeSplitSource, recordSplitRun, runPiece, sourceProblem, splitEncoder } from './split'
import type { SealedTarget } from './sealedOutput'
import { mainVideo, outputInfo, recordedSource, withStreamTags, type SplitSettings, type SplitSource } from '../shared/split'
import { untitled } from '../shared/titles'
import { bulkTargets, finishedInList, setArchived, type CleanupJob } from '../shared/jobCleanup'
import type { Project, RenderProgress } from '../shared/types'
import { PROTECTED_NAME, isProtectedPath, protectedId } from '../shared/library'
import { mediaStat } from './protectedPaths'
import { privateJobDir } from './library/access'
import { readsProtectedContent } from './privateRender'
import { decryptChunked, encryptChunked } from './chunked'
import { keyring } from './keyring'
import {
  batchRunLabel,
  cpuRetryEtaNote,
  laterScaleFromEta,
  lockedProtectedInputsMessage,
  projectMarkingBadOverlays,
  renderJobWasResumed,
  spacePauseErrorMessage,
  spacePauseIsSafe,
  unexpectedInputsMessage
} from './jobsComplexityHelpers'

const LOW_DISK_BYTES = 300e6

let jobs: Job[] = []
let loaded = false
let saveTimer: NodeJS.Timeout | undefined
let notifyTimer: NodeJS.Timeout | undefined
let running: { id: string; abort: AbortController; done: Promise<void> } | null = null
const renderProgress = new Map<string, RenderProgress>()
const rates = new Map<string, { started: number; doneAtStart: number }>()
let onChange: (summaries: JobSummary[]) => void = () => {}

const settingsHash = (s: ConvertSettings): string =>
  createHash('sha1').update(JSON.stringify({ ...s, destination: null, keepFolders: null })).digest('hex').slice(0, 12)

async function sourceSig(file: string, s: ConvertSettings): Promise<string | null> {
  const st = await mediaStat(file).catch(() => null)
  return st ? `${st.size}|${Math.round(st.mtimeMs)}|${settingsHash(s)}` : null
}

// ---------- persistence ----------

/** Job records are app files: encrypted with everything else when encryption is on. */
/** Finished outputs not yet in the wipe index (which is sealed separately and works while locked). */
const unindexed: string[] = []

function scheduleSave(): void {
  // Throttled rather than debounced: a busy job changes constantly and must still be saved.
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = undefined
    if (unindexed.length) void updateWipeIndex({ addOutputs: unindexed.splice(0) })
    void save()
  }, 1000)
}

const KEEP_FINISHED = 50
/** The Archive keeps more history; the oldest archived records go first beyond this. */
const KEEP_ARCHIVED = 500

/** D11: with encryption off the queue may carry on while the screen lock is on, if the person chose that (never in a decoy session). */
let lockedQueue: () => boolean = () => false
export const setLockedQueue = (fn: () => boolean): void => {
  lockedQueue = fn
}
const lockedNow = (): boolean => isLocked() && !(lockedQueue() && !isEncrypted() && !inDecoy())

/** Unfinished work that needs keys (protected project, protected input or a protected Library destination): a lock will pause it. */
export function protectedJobsActive(): boolean {
  const live = (st: JobStatus): boolean => st === 'running' || st === 'queued'
  if (jobs.some((j) => live(j.status) && (readsProtected(j) || protectedInputs(j).length > 0 || !!j.library?.domain || (j.type === 'render' && !!j.protectedBy)))) return true
  return external.some((e) => e.list().some((s) => live(s.status) && !!s.library?.domain))
}

async function save(): Promise<void> {
  if (!loaded || frozen || lockedNow()) return
  // Older finished jobs beyond the list's limit move to the Archive (dated when they ended, so they sort as old).
  const finished = jobs.filter((j) => (j.status === 'done' || j.status === 'cancelled') && !j.archivedAt)
  const overflow = finished.slice(0, Math.max(0, finished.length - KEEP_FINISHED))
  for (const j of overflow) j.archivedAt = j.finishedAt ?? j.createdAt
  if (overflow.length) notify()
  const archived = jobs.filter((j) => j.archivedAt).sort((a, b) => a.archivedAt! - b.archivedAt!)
  const drop = new Set(archived.slice(0, Math.max(0, archived.length - KEEP_ARCHIVED)))
  if (drop.size) {
    for (const j of drop) if (j.library?.temp) void rm(j.library.temp, { recursive: true, force: true }).catch(() => {})
    jobs = jobs.filter((j) => !drop.has(j))
  }
  await writeAppJson('jobs', jobs.map(forDisk), true).catch(() => {})
}

/** A render's project while its own password is locked: settings only, no files or texts. */
const standIn = (p: Project): Project => normalizeProject({ version: 4, render: p.render } as Partial<Project>)
const sealedCopies = new WeakMap<Project, string>()

/** What is saved of a job: a project with its own password is only ever written sealed. */
function forDisk(j: Job): Job {
  // A finished job no longer needs the page record it carried for the Library item (the item's own index holds it).
  if (j.library?.source && (j.status === 'done' || j.status === 'cancelled')) {
    const { source: _gone, ...lib } = j.library
    return { ...j, library: lib } as Job
  }
  if (j.type !== 'render' || !j.protectedBy || j.sealed) return j
  const { projectFile, ...rest } = j
  let sealed = sealedCopies.get(j.project)
  if (!sealed) {
    const key = keyring.handleFor(j.protectedBy, 'project')
    if (!key) return { ...rest, project: standIn(j.project), skippedInputs: [] }
    const plain = Buffer.from(JSON.stringify({ project: j.project, skippedInputs: j.skippedInputs, projectFile }), 'utf8')
    sealed = encryptChunked(key, Buffer.from(j.protectedBy, 'hex'), plain).toString('base64')
    sealedCopies.set(j.project, sealed)
  }
  return { ...rest, project: standIn(j.project), skippedInputs: [], sealed }
}

/** Gives a sealed job its project back once that project's password was entered. */
function openSealed(j: RenderJob): boolean {
  if (!j.sealed || !j.protectedBy) return true
  const key = keyring.handleFor(j.protectedBy, 'project')
  if (!key) return false
  try {
    const v = JSON.parse(decryptChunked(key, Buffer.from(j.sealed, 'base64')).toString('utf8')) as { project: Project; skippedInputs?: string[]; projectFile?: string }
    j.project = v.project.version === 4 ? v.project : normalizeProject(v.project)
    j.skippedInputs = Array.isArray(v.skippedInputs) ? v.skippedInputs : []
    if (typeof v.projectFile === 'string') j.projectFile = v.projectFile
    sealedCopies.set(j.project, j.sealed)
    delete j.sealed
    return true
  } catch {
    return false
  }
}

/** Deletes this job's unfinished `*.part.*` files (the saved record can lag the disk by a second). */
async function removeParts(job: ConvertJob | SplitJob): Promise<void> {
  const units: { out: string; status: string }[] = job.units
  const parts = new Set(units.filter((u) => u.status === 'pending' && u.out).map((u) => partPath(u.out).toLowerCase()))
  const dirs = new Set(units.filter((u) => u.out).map((u) => path.dirname(u.out)))
  for (const dir of dirs) {
    const names = await readdir(dir).catch(() => [] as string[])
    for (const n of names) {
      const full = path.join(dir, n)
      if (parts.has(full.toLowerCase())) await rm(full, { force: true }).catch(() => {})
    }
  }
}

let oldTaskConcurrency: () => number = () => 2

/** `taskConcurrency` comes from settings, for jobs queued by versions without performance modes. */
export async function initJobs(notify: (s: JobSummary[]) => void, taskConcurrency: () => number): Promise<void> {
  onChange = notify
  oldTaskConcurrency = taskConcurrency
  await loadJobs()
}

/** Exactly how older versions ran jobs: CPU encoding, workers from "N at a time", threads split across them. */
function legacyPlan(): Budget {
  const w = Math.min(4, Math.max(1, oldTaskConcurrency() || 2))
  const seg = Math.min(6, w + 1)
  return {
    mode: 'custom',
    workers: w,
    segmentWorkers: seg,
    threads: CPU_COUNT,
    threadsPerWorker: Math.max(2, Math.floor(CPU_COUNT / w)),
    threadsPerSegment: Math.max(1, Math.floor(CPU_COUNT / seg)),
    composeThreads: Math.min(16, CPU_COUNT),
    scan: 6,
    thumbs: 3,
    heicWorkers: Math.max(1, Math.min(3, Math.floor(CPU_COUNT / 4))),
    memoryMB: 8192,
    encoder: CPU_ENCODER,
    segmentEncoder: CPU_ENCODER,
    hwDecode: false,
    notes: ['Queued by an earlier version of the app: runs on the CPU, as it did then.']
  }
}

/** Loads saved jobs once the app is unlocked. Interrupted jobs come back paused. */
export async function loadJobs(): Promise<void> {
  if (loaded || isLocked()) return
  const stored = await readAppJson<Job[]>('jobs').catch(() => null)
  jobs = Array.isArray(stored) ? stored : []
  for (const job of jobs) {
    job.plan ??= legacyPlan()
    if (job.status === 'running' || job.status === 'queued') {
      job.status = 'paused'
      job.interrupted = true
    }
    if (job.type === 'convert' || job.type === 'split') {
      for (const u of job.units) if (u.status === 'running') u.status = 'pending'
      if (job.status !== 'done' && job.status !== 'cancelled') await removeParts(job)
    } else {
      // Queued by an earlier version: give it the arrangement it would have rendered.
      if (job.project.version !== 4) job.project = normalizeProject(job.project)
      for (const b of job.batches) if (b.status === 'running') b.status = 'pending'
      if (!openSealed(job) && job.status !== 'done' && job.status !== 'cancelled') {
        job.status = 'paused'
        job.lockPaused = true
        job.error = PROJECT_LOCKED
      }
    }
  }
  loaded = true
  notify()
}

let frozen = false

/** Stops running work without recording it, so the job comes back as interrupted (quit, wipe). */
export function abortAllJobs(): void {
  frozen = true
  clearTimeout(saveTimer)
  running?.abort.abort()
}

// ---------- summaries ----------

function summarize(job: Job): JobSummary {
  const s = summarizeJob(job)
  // Outputs deleted from the Jobs tab: nothing left to play or add.
  if (job.outputsDeletedAt) s.outputs = []
  return s
}

/** A project with its own password whose key isn't open: its jobs show only their neutral title. */
const isProjectLocked = (job: Job): boolean => job.type === 'render' && !!job.protectedBy && (!!job.sealed || !keyring.isUnlocked(job.protectedBy, 'project'))

function summarizeJob(job: Job): JobSummary {
  const base = {
    id: job.id,
    type: job.type,
    title: job.title,
    status: job.status,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    error: job.error,
    interrupted: job.interrupted,
    stages: !job.plan
      ? undefined
      : job.type === 'split'
        ? job.copy
          ? 'Copying: nothing is re-encoded'
          : `Re-encoding: ${job.encoder ?? 'CPU'}`
      : job.type === 'convert' && !VIDEO_ENCODE_OPS.includes(job.settings.op)
        ? 'Processing: CPU (no video encoding in this conversion)'
        : job.type === 'render' && (job.finalEncoder || job.project.render.format)
          ? `Clips: ${encoderLabel(job.plan.segmentEncoder)} · Final encode: ${job.finalEncoder ?? formatOf(job.project.render).label}`
          : stageLabel(job.plan, job.type),
    workers: job.type === 'render' ? job.plan?.segmentWorkers : job.plan?.workers,
    fallback: job.fallback,
    needsCpu: job.needsCpu,
    warnings: job.warnings,
    lockPaused: job.lockPaused,
    archivedAt: job.archivedAt,
    outputsDeletedAt: job.outputsDeletedAt,
    projectLocked: isProjectLocked(job) || undefined,
    library: job.library
      ? { folderId: job.library.folderId, domain: job.library.domain, keepFile: job.library.keepFile, delivered: job.library.delivered?.length ?? 0 }
      : undefined
  }
  if (job.type === 'convert') {
    let done = 0, failed = 0, skipped = 0, runningCount = 0
    for (const u of job.units) {
      if (u.status === 'done') done++
      else if (u.status === 'failed') failed++
      else if (u.status === 'skipped') skipped++
      else if (u.status === 'running') runningCount++
    }
    const total = job.units.length
    const rate = rates.get(job.id)
    let eta: number | null = null
    const finished = done + failed + skipped
    if (job.status === 'running' && rate && finished - rate.doneAtStart >= 3) {
      const perUnit = (Date.now() - rate.started) / 1000 / (finished - rate.doneAtStart)
      eta = perUnit * (total - finished)
    }
    return { ...base, total, done, failed, skipped, running: runningCount, eta, destRoot: job.library?.temp ? undefined : job.destRoot, outputs: [] }
  }
  if (job.type === 'split') {
    let done = 0, failed = 0, runningCount = 0
    for (const u of job.units) {
      if (u.status === 'done') done++
      else if (u.status === 'failed') failed++
      else if (u.status === 'running') runningCount++
    }
    return {
      ...base,
      total: job.units.length,
      done,
      failed,
      skipped: 0,
      running: runningCount,
      eta: job.status === 'running' ? splitRemaining(job)?.mid ?? null : null,
      destRoot: job.library?.temp ? undefined : job.destRoot,
      outputs: jobOutputs(job.id).map((o) => o.out),
      spacePaused: job.spacePaused,
      copy: job.copy
    }
  }
  const p = renderProgress.get(job.id)
  // Counted in files: an equal-part export counts its parts, a main file its versions.
  const files = (b: RenderBatch): number => b.parts?.length ?? 1 + (b.versions?.length ?? 0)
  const doneFiles = batchDoneFiles
  const outputs = job.batches.flatMap(doneFiles)
  const failed = job.batches.filter((b) => b.status === 'failed').reduce((n, b) => n + files(b) - doneFiles(b).length, 0)
  return {
    ...base,
    total: job.batches.reduce((n, b) => n + files(b), 0),
    done: outputs.length,
    failed,
    skipped: 0,
    running: job.batches.filter((b) => b.status === 'running').length,
    eta: job.status === 'running' ? (p?.eta ?? null) : null,
    destRoot: job.library?.temp ? undefined : job.outputDir,
    outputs: job.library ? jobOutputs(job.id).map((o) => o.out) : outputs,
    render: job.status === 'running' || job.status === 'paused' ? p : undefined,
    estimate: job.estimate,
    measured: job.measured,
    spacePaused: job.spacePaused
  }
}

const splitStarts = new Map<string, { started: number; secondsAtStart: number }>()
const pieceSeconds = (j: SplitJob, done: boolean): number => j.units.reduce((n, u) => n + (!done || u.status === 'done' ? u.to - u.at : 0), 0)

/** A split job's remaining time: from its own speed once a piece is done, from its estimate before. */
function splitRemaining(j: SplitJob): Range | null {
  const total = pieceSeconds(j, false)
  const done = pieceSeconds(j, true)
  const left = total - done
  const r = splitStarts.get(j.id)
  if (j.status === 'running' && r && done > r.secondsAtStart && Date.now() - r.started > 2000) {
    const mid = (((Date.now() - r.started) / 1000) * left) / (done - r.secondsAtStart)
    return { low: mid * 0.8, mid, high: mid * 1.3 }
  }
  if (!j.estimate) return null
  const f = total > 0 ? left / total : 0
  return { low: j.estimate.time.low * f, mid: j.estimate.time.mid * f, high: j.estimate.time.high * f }
}

/** True while an export, conversion or split is running (background preparation waits meanwhile). */
export const jobsRunning = (): boolean => jobs.some((j) => j.status === 'running')

/** Summaries, with each queued export's waiting time: the queue runs one job at a time, in order. */
export function listJobs(): JobSummary[] {
  const out = jobs.map(summarize)
  const own = out.length
  const ahead = { low: 0, mid: 0, high: 0 }
  let known = true
  const now = Date.now()
  jobs.forEach((j, i) => {
    if (j.status !== 'running' && j.status !== 'queued') return
    const s = out[i]
    const left: Range | null =
      j.type === 'render'
        ? j.estimate || s.eta != null ? remainingRange(j) : null
        : j.type === 'split'
          ? splitRemaining(j)
          : s.eta != null ? { low: s.eta * 0.7, mid: s.eta, high: s.eta * 1.5 } : null
    if (j.type === 'render' || j.type === 'split') {
      s.timing = {
        waiting: j.status === 'queued' ? { ...ahead } : null,
        processing: left,
        finishAt: known && left ? now + (ahead.mid + left.mid) * 1000 : null
      }
    }
    if (left) {
      ahead.low += left.low
      ahead.mid += left.mid
      ahead.high += left.high
    } else known = false
  })
  return out.slice(0, own).concat(external.flatMap((e) => e.list()))
}

/**
 * Jobs that are not part of the one-at-a-time queue (extraction downloads, D7) register here: they are listed with the
 * others and answer the same controls, but never wait for or block an export.
 */
export interface ExternalJobs {
  list: () => JobSummary[]
  pause: (id: string) => boolean
  resume: (id: string) => boolean
  cancel: (id: string) => boolean
  retry: (id: string) => boolean
  /** Removes finished records among `ids`; returns how many. */
  remove: (ids: string[]) => number
  archive: (ids: string[], on: boolean) => number
  finishedIds: () => string[]
  /** Library areas are locking: jobs saving into them stop. */
  lockDomains: (domains: Set<string>) => void
  lockPaused: () => number
}
const external: ExternalJobs[] = []
export function registerExternalJobs(e: ExternalJobs): void {
  external.push(e)
}
/** Lets an external job source refresh the Jobs list. */
export const notifyJobs = (): void => notify()

/** What an external job needs to know about a queued Convert job. */
export function jobBrief(id: string): { status: JobStatus; done: number; total: number; failed: number; error?: string } | null {
  const j = jobs.find((x) => x.id === id)
  if (!j || j.type === 'render') return null
  const s = summarizeJob(j)
  return { status: j.status, done: s.done, total: s.total, failed: s.failed, error: j.error }
}
/** True once the saved job list has been read (it can't be while the app is locked). */
export const jobsLoaded = (): boolean => loaded

/** Local files and folders the saved Convert and Split jobs still need (inputs, outputs, temporary output folders). */
export function referencedPaths(): string[] {
  const out: string[] = []
  for (const j of jobs) {
    if (j.type === 'render' || j.status === 'done' || j.status === 'cancelled') continue
    for (const u of j.units) out.push('src' in u ? u.src : '', u.out)
    if (j.library?.temp) out.push(j.library.temp)
  }
  return out.filter(Boolean)
}
const watchers = new Set<() => void>()
export function watchJobs(fn: () => void): void {
  watchers.add(fn)
}

/** Batched so thousands of unit completions don't flood the renderer. */
function notify(): void {
  if (notifyTimer) return
  notifyTimer = setTimeout(() => {
    notifyTimer = undefined
    onChange(listJobs())
    for (const w of watchers) w()
  }, 250)
}

function changed(): void {
  notify()
  scheduleSave()
}

/** Failed and skipped units (and notes), for the job's problem list. */
export function jobProblems(id: string, limit = 1000): JobProblem[] {
  const job = jobs.find((j) => j.id === id)
  if (!job) return []
  if (job.type === 'render') {
    return job.batches
      .filter((b) => b.status === 'failed')
      .map((b) => ({ src: `Video ${b.index + 1}`, status: b.status, error: b.error }))
  }
  if (job.type === 'split') {
    return job.units
      .filter((u) => u.status === 'failed')
      .slice(0, limit)
      .map((u) => ({ src: u.out, status: u.status, error: u.error }))
  }
  return job.units
    .filter((u) => u.status === 'failed' || u.status === 'skipped' || u.note)
    .slice(0, limit)
    .map((u) => ({ src: u.src, status: u.status, error: u.error, note: u.note, out: u.status === 'done' ? u.out : undefined }))
}

/** Outputs of finished conversions, for adding to the library. */
const doneListeners = new Set<(id: string, type: Job['type']) => void>()

/** Called when a job finishes successfully. */
export function onJobDone(fn: (id: string, type: Job['type']) => void): () => void {
  doneListeners.add(fn)
  return () => doneListeners.delete(fn)
}

/** Every finished file of an export job (each batch, panel and part). */
export function renderOutputs(id: string): string[] {
  const job = jobs.find((j) => j.id === id)
  if (!job || job.type !== 'render') return []
  return job.batches.filter((b) => b.status === 'done').flatMap((b) => batchOutputs(b))
}

/** Where a finished output can be used from: the kept file, or its Library item when only that remains. */
function usable(job: Job, file: string): string {
  const out = job.library
  return (out && !out.keepFile && out.refs?.[file]) || file
}

/** Each finished file (with its source, for conversions) and what projects should use for it. */
export function jobOutputs(id: string): { src: string; out: string }[] {
  const job = jobs.find((j) => j.id === id)
  if (!job) return []
  // Files made only for the Library count once they're in it (until then they're temporary).
  const ok = (f: string): boolean => !job.library?.temp || inLibrary(job, f)
  if (job.outputsDeletedAt) return []
  if (job.type === 'convert') return job.units.filter((u) => u.status === 'done' && ok(u.out)).map((u) => ({ src: u.src, out: usable(job, u.out) }))
  return finishedOutputs(job)
    .filter(ok)
    .map((f) => ({ src: '', out: usable(job, f) }))
}

/** Adds a finished job's outputs to its Library folder (`failed` counts files it couldn't add), and makes its temporary output folder ready. */
export interface OutputDelivery {
  deliver: (files: string[], out: LibraryOutput, origin: 'export' | 'convert' | 'split', signal: AbortSignal) => Promise<{ failed: number; error?: string }>
  prepare: (out: LibraryOutput) => Promise<void>
  /** Where a job's outputs are written sealed (encrypted as FFmpeg writes them); null when the area is not open. */
  sealedTarget: (out: LibraryOutput) => SealedTarget | null
}
let delivery: OutputDelivery | null = null
export function setOutputDelivery(d: OutputDelivery): void {
  delivery = d
}

/** A job whose outputs go only into a protected Library folder writes them sealed, so no plain output file ever exists in staging. */
const sealedFor = (job: Job): SealedTarget | undefined => (job.library?.domain && job.library.temp ? delivery?.sealedTarget(job.library) ?? undefined : undefined)

const inLibrary = (job: Job, file: string): boolean => !!job.library?.delivered?.some((d) => samePath(d, file))

function finishedOutputs(job: Job): string[] {
  if (job.type === 'render') return job.batches.filter((b) => b.status === 'done').flatMap((b) => batchOutputs(b))
  return job.units.filter((u) => u.status === 'done' && u.out).map((u) => u.out)
}

/**
 * The job's work is done: its outputs go into the Library before it counts as finished, so a crash or
 * a lock before then leaves it resumable (outputs made in protected staging are gone after either and
 * are made again). A folder that can't take them pauses the job with the reason.
 */
async function deliverToLibrary(job: Job, signal: AbortSignal): Promise<void> {
  const out = job.library
  if (!out || !delivery || job.status !== 'running') return
  if (out.domain && !keyring.isUnlocked(out.domain, 'area')) {
    job.status = 'paused'
    job.lockPaused = true
    job.error = LOCK_PAUSE
    return
  }
  const origin = job.type === 'render' ? 'export' : job.type
  const r = await delivery.deliver(finishedOutputs(job), out, origin, signal)
  changed()
  if (signal.aborted || job.status !== 'running') return
  if (r.failed) {
    job.status = 'paused'
    job.error = `Finished, but ${r.failed.toLocaleString()} file${r.failed === 1 ? '' : 's'} couldn't be added to the Library${r.error ? ` (${r.error})` : ''}. Resume to try again.`
    return
  }
  if (out.temp) await rm(out.temp, { recursive: true, force: true }).catch(() => {})
}

// ---------- creating jobs ----------

/** Reserves unique output names: never overwrites, adds " (2)", " (3)"… on clashes. */
function reserve(dir: string, base: string, ext: string, taken: Set<string>): string {
  for (let n = 1; ; n++) {
    const name = n === 1 ? `${base}${ext}` : `${base} (${n})${ext}`
    const full = path.join(dir, name)
    const key = full.toLowerCase()
    if (!taken.has(key) && !existsSync(full)) {
      taken.add(key)
      return full
    }
  }
}

export async function addConvertJob(
  items: ConvertRequestItem[],
  settings: ConvertSettings,
  /** Where a new dated folder is made when no destination is set (normally the output folder's "Converted"). */
  convertRoot: string,
  sample: number | null,
  library: LibraryOutput | null = null
): Promise<{ ok: boolean; error?: string; id?: string; count?: number }> {
  const op = OPS[settings.op]
  const destRoot = (library?.temp ? null : settings.destination) ?? path.join(convertRoot, `${op.short}_${stamp()}${sample ? '_sample' : ''}`)
  const taken = new Set<string>()
  const units: ConvertUnit[] = []
  const asItem = (it: ConvertRequestItem): ConvertSource => ({
    id: '',
    path: it.path,
    name: path.basename(it.path),
    kind: it.kind,
    naturalDuration: it.naturalDuration,
    width: it.width,
    height: it.height,
    hasAudio: it.hasAudio,
    size: it.size
  })
  let bytes = 0
  let toConvert = 0
  for (const it of items) {
    const plan = planUnit(asItem(it), settings)
    if (!plan.ok) {
      // Recorded so the job's problem list explains every selected file.
      if (!sample) units.push({ src: it.path, out: '', kind: it.kind, duration: it.naturalDuration, status: 'skipped', error: plan.reason })
      continue
    }
    if (sample && toConvert >= sample) break
    toConvert++
    let dir = destRoot
    const prot = isProtectedPath(it.path)
    if (settings.keepFolders && it.root && !prot) {
      const rel = path.relative(it.root, path.dirname(it.path))
      if (!rel.startsWith('..') && !path.isAbsolute(rel)) dir = path.join(destRoot, path.basename(it.root), rel)
    }
    // Encrypted Library items: a neutral output name (their reference has a colon and their id).
    const base = prot ? PROTECTED_NAME : path.basename(it.path, path.extname(it.path))
    const out = reserve(dir, base, outputExt(settings, it.path), taken)
    if (path.resolve(out).toLowerCase() === path.resolve(it.path).toLowerCase()) continue
    const pixels = it.width && it.height ? it.width * it.height : undefined
    units.push({ src: it.path, out, kind: it.kind, duration: it.naturalDuration, hasAudio: it.hasAudio, status: 'pending', pixels })
    bytes += unitBytes(asItem(it), settings)
  }
  if (!toConvert) return { ok: false, error: 'None of the selected files can be converted with this preset.' }
  const space = await checkSpace([{ dir: destRoot, bytes }])
  if (space) return { ok: false, error: space }

  const job: ConvertJob = {
    id: randomUUID(),
    type: 'convert',
    title: `${sample ? 'Sample: ' : ''}${op.label} · ${toConvert.toLocaleString()} files`,
    status: 'queued',
    createdAt: Date.now(),
    settings,
    destRoot,
    units,
    plan: budgetFor({ units: toConvert }),
    library
  }
  jobs.push(job)
  changed()
  void pump()
  return { ok: true, id: job.id, count: toConvert }
}

const samePath = (a: string, b: string): boolean => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()

/** Output paths that queued or running render and split jobs will write. */
function reservedOutputs(): string[] {
  return jobs.flatMap((j) =>
    j.status === 'done' || j.status === 'cancelled' || (j.status === 'failed' && j.type === 'render')
      ? []
      : j.type === 'render'
        ? j.batches.flatMap(batchPendingFiles)
        : j.type === 'split'
          ? j.units.filter((u) => u.status !== 'done').map((u) => u.out)
          : []
  )
}

/**
 * Output paths for an export, decided when it is queued. Numbering skips existing files, unfinished
 * `.part` files and paths other queued exports will write; replacing never targets one of the
 * project's own inputs or a file another queued export is writing.
 */
export function exportTargets(project: Project, outputDir: string, req: ExportRequest): ExportTargets {
  const fmt = { ...formatOf(project.render), ext: exportOutputExt(formatOf(project.render), req) }
  const base = cleanFileName(req.name) || defaultExportName(new Date())
  const suffixes = exportSuffixes(req, project.render.batchCount)
  const reserved = reservedOutputs()
  const inputs = [...project.media, ...project.audio, ...(project.layerMedia ?? []), ...(project.fonts ?? [])].map((m) => m.path)
  const busy = (f: string): boolean => existsSync(f) || existsSync(partFile(f)) || reserved.some((r) => samePath(r, f))
  const files: string[] = []
  const existing: string[] = []
  if (splitCount(req) && req.collision === 'number') {
    // Parts are numbered as one set: "Name (2)_part_001_of_004" … when any of them is taken.
    for (let n = 1; ; n++) {
      const set = suffixes.map((sfx) => path.join(outputDir, `${base}${n > 1 ? ` (${n})` : ''}${sfx}${fmt.ext}`))
      if (!set.some(busy)) return { files: set, existing }
    }
  }
  for (const sfx of suffixes) {
    let f = path.join(outputDir, `${base}${sfx}${fmt.ext}`)
    if (req.collision === 'replace') {
      if (inputs.some((i) => samePath(i, f))) return { files, existing, error: `${path.basename(f)} is one of this montage's own files, so it can't be replaced.` }
      if (reserved.some((r) => samePath(r, f))) return { files, existing, error: `Another export in the queue is writing ${path.basename(f)}.` }
      if (existsSync(f)) existing.push(f)
    } else {
      for (let n = 2; busy(f) || files.some((x) => samePath(x, f)); n++) f = path.join(outputDir, `${base}${sfx} (${n})${fmt.ext}`)
    }
    files.push(f)
  }
  return { files, existing }
}

/** The plan, output names and estimate of a split as set up now (names skip what queued jobs will write). */
export async function splitEstimate(file: string, s: SplitSettings, outputDir: string, signal?: AbortSignal): Promise<Awaited<ReturnType<typeof estimateSplitJob>>> {
  const src = await probeSplitSource(file, signal)
  return estimateSplitJob(src, s, outputDir, reservedOutputs(), signal)
}

/** Queues a Split / Trim job. The source is probed again here, so the job cuts exactly the file on disk now. */
export async function addSplitJob(file: string, s: SplitSettings, outputDir: string, library: LibraryOutput | null = null): Promise<{ ok: boolean; error?: string; id?: string }> {
  let src: SplitSource
  try {
    src = await probeSplitSource(file)
  } catch (err) {
    return { ok: false, error: sourceProblem(err) }
  }
  const r = await estimateSplitJob(src, s, outputDir, reservedOutputs())
  if (r.plan.problem) return { ok: false, error: r.plan.problem }
  if (r.targets.error) return { ok: false, error: r.targets.error }
  const destRoot = path.dirname(r.targets.files[0])
  const space = await checkSpace([{ dir: destRoot, bytes: r.estimate?.size.high ?? 0 }])
  if (space) return { ok: false, error: space }
  const n = r.plan.planned.length
  const what = s.mode === 'ranges' ? `${n} extract${n === 1 ? '' : 's'}` : n === 1 ? 'trim' : `${n} parts`
  const job: SplitJob = {
    id: randomUUID(),
    type: 'split',
    title: `Split / Trim · ${what} · ${r.plan.method.copy ? 'copied' : outputInfo(src, s.output)?.kind === 'audio' ? 'sound re-encoded' : 're-encoded'}`,
    status: 'queued',
    createdAt: Date.now(),
    // Protected items: no stream titles in the record (see `recordedSource`).
    source: recordedSource(src),
    settings: s,
    copy: r.plan.method.copy,
    encoder: r.encoder ?? undefined,
    destRoot,
    units: r.plan.planned.map((p, i) => ({ out: r.targets.files[i], start: p.start, end: p.end, at: p.at, to: p.to, status: 'pending' })),
    estimate: r.estimate ? { time: r.estimate.time, size: r.estimate.size } : undefined,
    builtIn: r.builtIn ?? undefined,
    plan: budgetFor({ units: n }),
    library
  }
  jobs.push(job)
  changed()
  void pump()
  return { ok: true, id: job.id }
}

/**
 * The immutable snapshot a render job runs: the normalized project with its arrangement, the output
 * files and what each holds. The estimate is made from exactly this, so its numbers match the job.
 */
export function renderSnapshot(input: Project, outputDir: string, request?: ExportRequest): ExportSnapshot & { title: string } {
  const p = normalizeProject(input)
  const project = needsRegenerate(p.arrangement, p) ? { ...p, arrangement: generateArrangement(p) } : p
  let batches: SnapshotBatch[]
  let title: string
  if (request) {
    if (request.scope === 'panels') {
      const problem = panelFilesProblem(project)
      if (problem) throw new Error(problem)
      if (!request.panels?.length) throw new Error('Choose at least one panel to export.')
    }
    const parts = splitCount(request)
    const range = exportRange(request)
    if (request.scope === 'range' && !(parts && !range) && !(range && range.end > range.start)) throw new Error('The range is empty.')
    const versions = request.versions?.length ? request.versions : null
    if (versions) {
      const problem = versionsProblem(project, request)
      if (problem) throw new Error(problem)
      const [W, H] = parseResolution(project.render.resolution)
      const bad = versions.map((v) => variantProblem(v, W, H)).find(Boolean)
      if (bad) throw new Error(bad)
    }
    const targets = exportTargets(project, outputDir, request)
    if (targets.error) throw new Error(targets.error)
    if (versions) {
      // The main file first, then one file per version (3514nbb).
      batches = [versionsBatch(targets.files, versions)]
    } else if (parts) {
      const fps = project.render.fps
      const total = Math.round(project.arrangement.duration * fps)
      const f0 = range ? Math.max(0, Math.min(total, Math.round(range.start * fps))) : 0
      const f1 = range ? Math.max(0, Math.min(total, Math.round(range.end * fps))) : total
      const problem = partsProblem(parts, f1 - f0)
      if (problem) throw new Error(problem)
      const spans = partSpans(f0, f1, parts)
      batches = [{ index: 0, out: targets.files[0], parts: spans.map((p, i) => ({ out: targets.files[i], f0: p.f0, f1: p.f1, status: 'pending' as const })) }]
    } else {
      batches = targets.files.map((out, i) => ({
        index: request.scope === 'full' ? i : 0,
        out,
        ...(request.scope === 'panels' ? { panel: request.panels![i] } : {})
      }))
    }
    const n = batches.length
    title =
      request.scope === 'panels'
        ? `Montage · ${n} panel file${n > 1 ? 's' : ''}`
        : parts
          ? `Montage · ${parts} part${parts > 1 ? 's' : ''}`
          : request.scope === 'range'
            ? 'Montage · From/To range'
            : versions
              ? `Montage video · ${versions.length + 1} versions`
              : n > 1 ? `Montage · ${n} videos` : 'Montage video'
  } else {
    const count = Math.max(1, Math.floor(project.render.batchCount))
    batches = Array.from({ length: count }, (_, index) => ({ index }))
    title = count > 1 ? `Montage · ${count} videos` : 'Montage video'
  }
  const id = createHash('sha1').update(JSON.stringify([untitled(project), outputDir, request ?? null, batches])).digest('hex')
  return { project, outputDir, batches, request, id, title }
}

/** Numbers only, for the job record. */
function jobEstimate(e: ExportEstimate): JobEstimate {
  return {
    time: e.time,
    size: e.size,
    peak: e.peak,
    basis: e.basis,
    batches: e.batches.map((b) => ({ time: b.time, size: b.size, stages: b.stages.map((s) => ({ stage: s.stage, mid: s.mid })) })),
    volumes: e.volumes.map((v) => ({ name: v.name, need: v.need, free: v.free }))
  }
}

export function addRenderJob(
  input: Project,
  outputDir: string,
  skippedInputs: string[],
  request?: ExportRequest,
  protectedBy?: string | null,
  projectFile?: string | null,
  library: LibraryOutput | null = null
): string {
  if (protectedBy && !keyring.isUnlocked(protectedBy, 'project')) throw new Error(PROJECT_LOCKED)
  const j2kFmt = formatOf(input.render)
  const j2kRefusal = j2kRequestProblem(j2kFmt, request)
  if (j2kRefusal) throw new Error(j2kRefusal)
  // A sequence is a folder of files; the Library takes single files (an MXF master goes there like any video).
  if (j2kFmt.video === 'jpeg2000' && library && request?.j2k?.wrapper !== 'mxf') throw new Error('A JPEG 2000 image sequence is a folder of files and can’t go into the Library. Choose MXF, or export to a folder.')
  const snap = renderSnapshot(input, outputDir, request)
  const { project } = snap
  const job: RenderJob = {
    ...(protectedBy ? { protectedBy } : {}),
    ...(projectFile ? { projectFile } : {}),
    library,
    id: randomUUID(),
    type: 'render',
    title: snap.title,
    status: 'queued',
    createdAt: Date.now(),
    project,
    outputDir,
    batches: snap.batches.map((b) => ({
      ...b,
      ...(b.parts ? { parts: b.parts.map((p) => ({ ...p })) } : {}),
      ...(b.versions ? { versions: b.versions.map((v) => ({ ...v })) } : {}),
      status: 'pending'
    })),
    skippedInputs,
    plan: budgetFor({ units: project.media.length }),
    ...(request ? { export: request } : {})
  }
  // The estimate shown in the dialog was made from this same snapshot; otherwise make one now.
  const shown = estimateFor(snap.id)
  if (shown) job.estimate = jobEstimate(shown)
  else {
    void estimateSnapshot(snap, new AbortController().signal, queueAhead(job.id))
      .then((e) => {
        job.estimate = jobEstimate(e)
        changed()
      })
      .catch(() => {})
  }
  jobs.push(job)
  changed()
  void pump()
  return job.id
}

/** Remaining time and output bytes of the render jobs ahead of `id` (or of all, when it isn't queued yet). */
export function queueAhead(id?: string): QueueAhead {
  const time = { low: 0, mid: 0, high: 0 }
  const outputs: QueueAhead['outputs'] = []
  const renders: NonNullable<QueueAhead['renders']> = []
  for (const j of jobs) {
    if (j.id === id) break
    if (j.status !== 'running' && j.status !== 'queued') continue
    if (j.type === 'split') {
      const left = splitRemaining(j)
      if (left) {
        time.low += left.low
        time.mid += left.mid
        time.high += left.high
      }
      if (j.estimate) outputs.push({ dir: j.destRoot, bytes: j.estimate.size.mid * (1 - j.units.filter((u) => u.status === 'done').length / Math.max(1, j.units.length)) })
      continue
    }
    if (j.type === 'convert') {
      const eta = j.status === 'running' ? summarize(j).eta : null
      if (eta) {
        time.low += eta * 0.7
        time.mid += eta
        time.high += eta * 1.5
      }
      continue
    }
    const left = remainingRange(j)
    time.low += left.low
    time.mid += left.mid
    time.high += left.high
    j.batches.forEach((b, i) => {
      if (b.status !== 'done') for (const e of estimateRows(j, i)) outputs.push({ dir: b.out ? path.dirname(b.out) : j.outputDir, bytes: e.size.mid })
    })
    const pending = j.batches.filter((b) => b.status !== 'done').map((b) => ({ index: b.index, panel: b.panel, parts: b.parts }))
    if (pending.length) renders.push({ project: j.project, batches: pending, range: exportRange(j.export), plan: j.plan ?? legacyPlan() })
  }
  return { time, outputs, renders }
}

/** A render job's remaining processing time: live while it runs, from its estimate otherwise. */
function remainingRange(j: RenderJob): Range {
  const eta = renderProgress.get(j.id)?.eta
  if (j.status === 'running' && eta != null) return { low: eta * 0.8, mid: eta, high: eta * 1.3 }
  const r = { low: 0, mid: 0, high: 0 }
  j.batches.forEach((b, i) => {
    if (b.status === 'done') return
    for (const { time: t } of estimateRows(j, i)) {
      r.low += t.low
      r.mid += t.mid
      r.high += t.high
    }
  })
  return r
}

/** The estimate rows of batch `i`: its own, then one per version (only a single-video export has versions, so they follow row 0). */
function estimateRows(j: RenderJob, i: number): NonNullable<RenderJob['estimate']>['batches'] {
  const rows = j.estimate?.batches ?? []
  const n = j.batches[i]?.versions?.length ?? 0
  return rows.slice(i, i + 1 + n)
}

/** Moves the unfinished outputs of a stopped render job to another folder (names kept, numbered on clashes). */
export async function changeJobOutputDir(id: string, dir: string): Promise<void> {
  const job = jobs.find((j) => j.id === id)
  if (!job || job.type !== 'render') throw new Error('No such export.')
  if (job.status !== 'paused' && job.status !== 'failed') throw new Error('Pause the export first.')
  if (running?.id === id) {
    // Paused between clips: clips in progress are dropped (finished ones stay cached) so the video restarts in the new folder.
    running.abort.abort()
    for (let i = 0; i < 300 && running?.id === id; i++) await new Promise((r) => setTimeout(r, 100))
    if (running?.id === id) throw new Error('The export is still stopping. Try again in a moment.')
  }
  const reserved = reservedOutputs().filter((r) => !job.batches.some((b) => batchOutputs(b).some((o) => samePath(o, r))))
  const taken: string[] = []
  const moved = (out: string): string => {
    const ext = path.extname(out)
    const base = path.basename(out, ext)
    let f = path.join(dir, `${base}${ext}`)
    const busy = (x: string): boolean => existsSync(x) || existsSync(partFile(x)) || reserved.some((r) => samePath(r, x)) || taken.some((t) => samePath(t, x))
    for (let n = 2; busy(f); n++) f = path.join(dir, `${base} (${n})${ext}`)
    taken.push(f)
    return f
  }
  for (const b of job.batches) {
    if (b.status === 'done' || !b.out) continue
    // Finished parts stay where they are; the rest are written in the new folder.
    if (b.parts) for (const p of b.parts) if (p.status !== 'done') p.out = moved(p.out)
    // A finished main file stays too; its unfinished versions move.
    for (const v of b.versions ?? []) if (v.status !== 'done') v.out = moved(v.out)
    b.out = b.parts ? b.parts[0].out : b.mainDone ? b.out : moved(b.out)
  }
  job.outputDir = dir
  await updateWipeIndex({ outputDir: dir })
  changed()
}

// ---------- controls ----------

export function pauseJob(id: string): void {
  if (external.some((e) => e.pause(id))) return
  const job = jobs.find((j) => j.id === id)
  if (job && (job.status === 'running' || job.status === 'queued')) {
    job.status = 'paused'
    // An export reading protected content stops instead of waiting, so the files it made from that
    // content don't stay on disk while it's paused; Resume makes them again.
    if (privateRun === id && running?.id === id) running.abort.abort()
    changed()
  }
}

export async function resumeJob(id: string): Promise<void> {
  if (external.some((e) => e.resume(id))) return
  const job = jobs.find((j) => j.id === id)
  if (job && (job.status === 'paused' || job.status === 'failed')) {
    const locked = await lockedReason(job)
    if (locked) {
      job.error = locked
      changed()
      return
    }
    // A job still finishing its current unit simply carries on.
    job.status = running?.id === id && !running.abort.signal.aborted ? 'running' : 'queued'
    job.error = undefined
    job.lockPaused = undefined
    // Running again: back in the main list, never hidden in the Archive.
    delete job.archivedAt
    if (job.type !== 'convert') job.spacePaused = undefined
    changed()
    void pump()
  }
}

export async function cancelJob(id: string): Promise<void> {
  if (external.some((e) => e.cancel(id))) return
  const job = jobs.find((j) => j.id === id)
  if (!job || job.status === 'done' || job.status === 'cancelled') return
  job.status = 'cancelled'
  job.finishedAt = Date.now()
  if (running?.id === id) running.abort.abort()
  changed()
}

export function retryJob(id: string): void {
  if (external.some((e) => e.retry(id))) return
  const job = jobs.find((j) => j.id === id)
  if (!job) return
  if (job.type === 'convert' || job.type === 'split') {
    for (const u of job.units) {
      if (u.status === 'failed') {
        u.status = 'pending'
        u.error = undefined
      }
    }
  } else {
    for (const b of job.batches) if (b.status === 'failed' || b.status === 'pending') b.status = 'pending'
  }
  delete job.archivedAt
  job.status = 'queued'
  job.error = undefined
  changed()
  void pump()
}

export function removeJob(id: string): void {
  removeJobs([id])
}

/** Takes records out of the list (finished files stay where they were saved). Active jobs are never removed. */
export function removeJobs(ids: string[]): number {
  const ext = external.reduce((n, e) => n + e.remove(ids), 0)
  return ext + removeQueueJobs(ids)
}

function removeQueueJobs(ids: string[]): number {
  const want = new Set(bulkTargets(jobs.map(cleanupFacts), ids, 'remove').ok)
  if (running) want.delete(running.id)
  if (!want.size) return 0
  for (const j of jobs) {
    // Files made only for the Library and not yet in it were never wanted on their own.
    if (want.has(j.id) && j.library?.temp) void rm(j.library.temp, { recursive: true, force: true }).catch(() => {})
  }
  jobs = jobs.filter((j) => !want.has(j.id))
  changed()
  return want.size
}

/** Archives (or restores) finished, failed and cancelled jobs; returns how many changed. */
export function archiveJobs(ids: string[], on: boolean): number {
  const want = new Set(ids)
  let n = external.reduce((k, e) => k + e.archive(ids, on), 0)
  const now = Date.now()
  for (const j of jobs) if (want.has(j.id) && setArchived(j, on, now)) n++
  if (n) changed()
  return n
}

export const archiveAllFinished = (): number => archiveJobs([...finishedInList(jobs), ...external.flatMap((e) => e.finishedIds())], true)

/** Clear archive: removes the archived records only; no file is touched. */
export const clearArchive = (): number => removeJobs(jobs.filter((j) => j.archivedAt).map((j) => j.id))

/** A job's output as recorded: the file, whether it should still be on disk, and its Library item's reference. */
export interface RecordedOutput {
  jobId: string
  file: string
  expected: boolean
  /** Delivered to the Library: what projects use for it (the file or `mmlib:` reference), and its area. */
  library?: { ref: string; domain: string | null; since: number }
}

const cleanupFacts = (j: Job): CleanupJob => ({ id: j.id, status: j.status, archivedAt: j.archivedAt, projectLocked: isProjectLocked(j) })

/**
 * Every output file of these jobs that deleting outputs would touch: finished files (with parts that
 * finished in a failed export) and what the Library got from them. Locked projects and active jobs are
 * left out with the reason.
 */
export function recordedOutputs(ids: string[]): { outputs: RecordedOutput[]; blocked: { jobId: string; reason: string }[] } {
  const { ok, skipped } = bulkTargets(jobs.map(cleanupFacts), ids, 'deleteOutputs')
  const blocked = skipped.map((s) => ({ jobId: s.id, reason: s.reason }))
  const outputs: RecordedOutput[] = []
  for (const id of ok) {
    const job = jobs.find((j) => j.id === id)!
    if (running?.id === id) {
      blocked.push({ jobId: id, reason: 'still stopping' })
      continue
    }
    if (job.outputsDeletedAt) continue
    const files =
      job.type === 'render'
        ? job.batches.flatMap(batchDoneFiles)
        : job.units.filter((u) => u.status === 'done' && u.out).map((u) => u.out)
    const lib = job.library
    for (const file of files) {
      const delivered = !!lib && inLibrary(job, file)
      outputs.push({
        jobId: id,
        file,
        // Made only for the Library: removed once it had its copy.
        expected: !lib || lib.keepFile || !delivered,
        ...(lib && delivered ? { library: { ref: lib.refs?.[file] ?? file, domain: lib.domain, since: job.createdAt } } : {})
      })
    }
  }
  return { outputs, blocked }
}

/** After deleting outputs: these jobs say so and offer nothing to play or add. */
export function markOutputsDeleted(ids: string[]): void {
  const now = Date.now()
  let n = 0
  for (const j of jobs)
    if (ids.includes(j.id)) {
      j.outputsDeletedAt = now
      n++
    }
  if (n) changed()
}

/** Encoders the running job is using right now, for the status display. */
export function activeEncoders(): EncoderRef[] {
  const job = running && jobs.find((j) => j.id === running!.id)
  if (!job?.plan || job.status !== 'running') return []
  if (job.type === 'convert') {
    if (!VIDEO_ENCODE_OPS.includes(job.settings.op)) return []
    return job.plan.hwMinSeconds && job.plan.encoder.kind !== 'x264' ? [CPU_ENCODER, job.plan.encoder] : [job.plan.encoder]
  }
  if (job.type === 'split') return job.copy || !job.encoder ? [] : [/^CPU/.test(job.encoder) ? CPU_ENCODER : job.plan.encoder]
  return [job.plan.segmentEncoder, job.plan.encoder]
}

/** The planned hardware encoder failed or disappeared: the user chose to finish this job on the CPU. */
export function continueOnCpu(id: string): void {
  const job = jobs.find((j) => j.id === id)
  if (!job?.plan || !job.needsCpu) return
  job.fallback = `Continuing on the CPU: ${job.needsCpu}`
  job.plan = { ...job.plan, encoder: CPU_ENCODER, segmentEncoder: CPU_ENCODER, hwDecode: false }
  job.needsCpu = undefined
  void resumeJob(id)
}

/** Switches the rest of this job to the CPU after a hardware failure, and records why. */
function applyFallback(job: Job, from: EncoderRef, reason: string): void {
  if (!job.plan) return
  const swap = (e: EncoderRef): EncoderRef => (e.testId && e.testId === from.testId ? CPU_ENCODER : e)
  job.plan = { ...job.plan, encoder: swap(job.plan.encoder), segmentEncoder: swap(job.plan.segmentEncoder), hwDecode: false }
  // Files already in flight may fail too; the first failure's reason is the one reported.
  if (!job.fallback?.includes(encoderLabel(from))) {
    job.fallback = `Switched to the CPU: ${encoderLabel(from)} failed (${reason.replace(/\.$/, '')}). Work already finished is kept.`
  }
  changed()
}

/** Why a job's planned hardware encoder can't be used now, or null when it can. */
async function planProblem(job: Job): Promise<string | null> {
  const plan = job.plan
  if (!plan) return null
  if (job.type === 'split' && (job.copy || /^CPU/.test(job.encoder ?? 'CPU'))) return null
  const used = (job.type === 'split' ? [plan.encoder] : [plan.encoder, plan.segmentEncoder]).filter((e) => e.kind !== 'x264')
  if (!used.length) return null
  const hw = await hardwareReady()
  for (const e of used) {
    if (isBlocked(e)) {
      const why = blockedEncoders().find((b) => b.id === e.testId)?.reason
      return `${encoderLabel(e)} failed earlier in this session${why ? ` (${why.replace(/\.$/, '')})` : ''}.`
    }
    const t = hw.tests.find((x) => x.id === e.testId)
    if (!t?.ok) return `${encoderLabel(e)} is not available on this computer now${t?.reason ? ` (${t.reason.replace(/\.$/, '')})` : ''}.`
  }
  return null
}

// ---------- running ----------

let held = false

/** Machine-wide token for a heavy job (one export at a time across profile processes). Null = another process has it; the job waits. */
type JobGate = () => Promise<{ release(): Promise<void> } | null>
let jobGate: JobGate | null = null
export const setJobGate = (g: JobGate | null): void => {
  jobGate = g
}

/** Keeps queued jobs waiting (while the benchmark runs). Returns false if a job is already running. */
export function holdQueue(on: boolean): boolean {
  if (on && running) return false
  held = on
  if (!on) void pump()
  return true
}

/** Runs queued jobs one at a time (each job runs its own units in parallel, bounded). */
async function pump(): Promise<void> {
  if (running || frozen || held || lockedNow()) return
  const job = jobs.find((j) => j.status === 'queued')
  if (!job) return
  const abort = new AbortController()
  let finished = (): void => {}
  running = { id: job.id, abort, done: new Promise<void>((r) => (finished = r)) }
  const locked = await lockedReason(job)
  if (locked) {
    // Queued while its folder or project was open, and locked since: it waits instead of failing.
    job.status = 'paused'
    job.lockPaused = true
    job.error = locked
    running = null
    finished()
    changed()
    setTimeout(() => void pump(), 0)
    return
  }
  const token = jobGate ? await jobGate().catch(() => null) : undefined
  if (token === null) {
    // Another profile is running a heavy job: stay queued and look again shortly.
    running = null
    finished()
    setTimeout(() => void pump(), 3000).unref()
    return
  }
  job.status = 'running'
  job.startedAt ??= Date.now()
  job.interrupted = undefined
  changed()
  try {
    // Never switch encoders silently: if the planned one is gone, wait for the user.
    const problem = await planProblem(job)
    if (problem) {
      job.status = 'paused'
      job.needsCpu = problem
      return
    }
    scheduler.setJobBudget(job.plan ?? null)
    if (job.library && delivery) await delivery.prepare(job.library)
    if (job.type === 'convert') await runConvert(job, abort.signal)
    else if (job.type === 'split') await runSplit(job, abort.signal)
    else await runRender(job, abort.signal)
    await deliverToLibrary(job, abort.signal)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (job.status === 'running') {
      job.status = 'failed'
      job.error = message
    }
  } finally {
    scheduler.setJobBudget(null)
    running = null
    finished()
    await token?.release().catch(() => {})
    if (clearCacheWhenIdle && !frozen) {
      clearCacheWhenIdle = false
      await clearRenderCache()
    }
    rates.delete(job.id)
    splitStarts.delete(job.id)
    renderProgress.delete(job.id)
    // Read through a function: controls change the status while the job awaits.
    const status = (): Job['status'] => job.status
    if (status() === 'running') job.status = 'done'
    if (status() === 'done') for (const fn of doneListeners) fn(job.id, job.type)
    if (job.type === 'render' && status() === 'cancelled' && (isEncrypted() || readsProtected(job)) && !frozen) await clearRenderCache()
    if (['done', 'failed', 'cancelled'].includes(status())) job.finishedAt = Date.now()
    changed()
    setTimeout(() => void pump(), 0)
  }
}

async function runConvert(job: ConvertJob, signal: AbortSignal): Promise<void> {
  await markOutputDir(job.destRoot)
  // Completed work is reused only when the output still exists and the source and settings are unchanged.
  for (const u of job.units) {
    if (u.status === 'done') {
      if (inLibrary(job, u.out)) continue
      const sig = await sourceSig(u.src, job.settings)
      if (!existsSync(u.out) || sig !== u.sig) u.status = 'pending'
    } else if (u.status === 'pending' && u.out) {
      // Finished just before a crash, after the last save. Names were free when the job was
      // queued and only appear after validation, so a file made since then is this job's output.
      const out = await stat(u.out).catch(() => null)
      if (out && out.mtimeMs >= job.createdAt) {
        u.status = 'done'
        u.sig = (await sourceSig(u.src, job.settings)) ?? undefined
        unindexed.push(u.out)
      }
    }
  }
  rates.set(job.id, { started: Date.now(), doneAtStart: job.units.filter((u) => u.status !== 'pending').length })
  changed()

  const plan = job.plan ?? legacyPlan()
  const encodes = VIDEO_ENCODE_OPS.includes(job.settings.op)
  const memFor = (u: ConvertUnit): number => {
    if (u.kind === 'image') return u.pixels ? 50 + Math.round((u.pixels * 12) / 1048576) : 150
    if (job.settings.op === 'extractAudio') return 60
    if (job.settings.op === 'videoToGif') return 250
    return u.pixels ? 150 + Math.round((u.pixels * 64) / 1048576) : 300
  }

  /** One file with the planned encoder; after a hardware failure, exactly one retry on the CPU. */
  const convertUnit = async (u: ConvertUnit, item: ConvertSource): Promise<string | undefined> => {
    const minSecs = job.plan!.hwMinSeconds ?? 0
    const longEnough = !minSecs || (item.naturalDuration ?? 0) >= minSecs
    const enc = encodes && u.kind !== 'image' && longEnough && !isBlocked(job.plan!.encoder) ? job.plan!.encoder : CPU_ENCODER
    const hw = enc.kind !== 'x264'
    // Decoding and scaling still run on the CPU unless GPU decoding applies, so the thread share is the same.
    const ctx: ConvertContext = { encoder: enc, threads: plan.threadsPerWorker, hwDecode: hw && job.plan!.hwDecode, sealed: sealedFor(job) }
    const want = { lane: 'work' as const, priority: 'background' as const, threads: ctx.threads, memMB: memFor(u), gpu: hw ? `${enc.kind}:${enc.device}` : null, gpuMemMB: ctx.hwDecode ? 500 : 300 }
    return scheduler.run(
      want,
      async () => {
        if (job.status !== 'running') throw new Error('cancelled')
        u.status = 'running'
        changed()
        try {
          return await convertOne(item, u.out, job.settings, ctx, signal)
        } catch (err) {
          if (signal.aborted || !hw || (err as { skip?: boolean }).skip) throw err
          const reason = shortReason(err)
          // If the CPU fails as well, the file itself is the problem and the encoder stays in use.
          await convertOne(item, u.out, job.settings, { encoder: CPU_ENCODER, threads: plan.threadsPerWorker, hwDecode: false, sealed: ctx.sealed }, signal)
          blockEncoder(enc.testId!, reason)
          applyFallback(job, enc, reason)
          return `encoded on the CPU because ${encoderLabel(enc)} failed`
        }
      },
      signal
    )
  }

  let next = 0
  const pending = job.units.filter((u) => u.status === 'pending')
  const worker = async (): Promise<void> => {
    while (next < pending.length && job.status === 'running' && !signal.aborted) {
      const u = pending[next++]
      if ((await freeBytes(path.dirname(u.out))) < LOW_DISK_BYTES) {
        job.status = 'paused'
        job.error = 'Paused: the destination drive is almost full.'
        changed()
        return
      }
      try {
        const sig = await sourceSig(u.src, job.settings)
        if (!sig) throw Object.assign(new Error('Source file is missing'), { skip: false })
        await markOutputDir(path.dirname(u.out)).catch(() => {})
        const item: ConvertSource = { id: '', path: u.src, name: path.basename(u.src), kind: u.kind, naturalDuration: u.duration, width: 0, height: 0, hasAudio: u.hasAudio }
        u.note = await convertUnit(u, item)
        u.sig = sig
        u.status = 'done'
        u.error = undefined
        unindexed.push(u.out)
      } catch (err) {
        if (signal.aborted || job.status !== 'running') {
          u.status = 'pending'
          return
        }
        const e = err as Error & { skip?: boolean }
        u.status = e.skip ? 'skipped' : 'failed'
        u.error = e.message.split('\n')[0].slice(0, 300)
      }
      changed()
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, plan.workers) }, worker))
  // Resumed while the workers were winding down: run again for what's left.
  if (job.status === 'running' && job.units.some((u) => u.status === 'pending')) {
    job.status = 'queued'
    return
  }
}

/** Copies are limited by the disk: two at a time keeps it busy without making it seek between many files. */
const COPY_WORKERS = 2

async function runSplit(job: SplitJob, signal: AbortSignal): Promise<void> {
  let src = job.source
  const st = await mediaStat(src.path).catch(() => null)
  if (!st) throw new Error('The source file is missing. Put it back (same name and folder) and resume, or remove this job.')
  if (st.size !== src.size || Math.round(st.mtimeMs) !== src.mtimeMs) {
    throw new Error('The source file changed since this job was queued, so the planned cuts may no longer match it. Remove this job and set up the split again.')
  }
  // A protected source's record has no stream titles: the pieces get them from the file, in memory only.
  if (isProtectedPath(src.path)) {
    const now = await probeSplitSource(src.path, signal).catch(() => null)
    if (signal.aborted) throw new Error('cancelled')
    if (now) src = withStreamTags(src, now)
  }
  await markOutputDir(job.destRoot)
  job.spacePaused = undefined
  for (const u of job.units) {
    if (u.status === 'done' && !existsSync(u.out) && !inLibrary(job, u.out)) u.status = 'pending'
    else if (u.status === 'pending') {
      // Pieces get their name only after they are checked, so one made since queueing is finished.
      const out = await stat(u.out).catch(() => null)
      if (out && out.mtimeMs >= job.createdAt) {
        u.status = 'done'
        unindexed.push(u.out)
      }
    }
  }
  const fresh = job.units.every((u) => u.status === 'pending')
  const started = Date.now()
  splitStarts.set(job.id, { started, secondsAtStart: pieceSeconds(job, true) })
  changed()

  const plan = job.plan ?? legacyPlan()
  let enc = job.copy ? CPU_ENCODER : splitEncoder(src, job.settings, plan.encoder)
  if (isBlocked(enc)) enc = CPU_ENCODER
  const v = mainVideo(src)
  const pixels = v?.width && v.height ? v.width * v.height : 0
  const threads = job.copy ? 1 : plan.threadsPerWorker
  const pending = job.units.filter((u) => u.status === 'pending')
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < pending.length && job.status === 'running' && !signal.aborted) {
      const u = pending[next++]
      if ((await freeBytes(job.destRoot)) < LOW_DISK_BYTES) {
        job.status = 'paused'
        job.spacePaused = true
        job.error = 'Paused: the destination drive is almost full. Finished pieces are kept; free up space, then resume.'
        changed()
        return
      }
      const hw = enc.kind !== 'x264'
      const want = {
        lane: 'work' as const,
        priority: 'background' as const,
        threads,
        memMB: job.copy ? 100 : 150 + Math.round((pixels * 64) / 1048576),
        gpu: hw ? `${enc.kind}:${enc.device}` : null,
        gpuMemMB: 300
      }
      try {
        const res = await scheduler.run(
          want,
          async () => {
            if (job.status !== 'running') throw new Error('cancelled')
            u.status = 'running'
            changed()
            const piece = { index: 0, start: u.start, end: u.end, at: u.at, to: u.to }
            const used = enc
            try {
              return await runPiece(src, job.settings, piece, job.copy, used, threads, u.out, signal, sealedFor(job))
            } catch (err) {
              if (signal.aborted || used.kind === 'x264') throw err
              const reason = shortReason(err)
              // If the CPU fails as well, the piece itself is the problem and the encoder stays in use.
              const r = await runPiece(src, job.settings, piece, job.copy, CPU_ENCODER, threads, u.out, signal, sealedFor(job))
              blockEncoder(used.testId!, reason)
              applyFallback(job, used, reason)
              enc = CPU_ENCODER
              job.encoder = 'CPU (x264 / x265)'
              return r
            }
          },
          signal
        )
        u.frames = res.frames
        u.seconds = res.seconds
        u.status = 'done'
        u.error = undefined
        unindexed.push(u.out)
      } catch (err) {
        if (signal.aborted || job.status !== 'running') {
          u.status = 'pending'
          return
        }
        u.status = 'failed'
        u.error = (err as Error).message.split('\n').slice(0, 2).join(' ').slice(0, 300)
      }
      changed()
    }
  }
  const workers = Math.max(1, Math.min(pending.length, job.copy ? COPY_WORKERS : plan.workers))
  await Promise.all(Array.from({ length: workers }, worker))
  if (job.status === 'running' && job.units.some((u) => u.status === 'pending')) {
    job.status = 'queued'
    return
  }
  const failed = job.units.filter((u) => u.status === 'failed').length
  if (job.status !== 'running') return
  if (failed) {
    job.status = 'failed'
    job.error = `${failed} of ${job.units.length} pieces failed. Finished pieces are kept; Retry redoes only the failed ones.`
    return
  }
  if (fresh && !job.fallback) {
    let bytes = 0
    for (const u of job.units) bytes += (await stat(u.out).catch(() => null))?.size ?? 0
    const hardware = !job.copy && !!job.encoder && !/^CPU/.test(job.encoder)
    await recordSplitRun(job.copy, hardware, bytes, (Date.now() - started) / 1000, job.builtIn ?? 0)
  }
}

/** Stops a render before a video starts because it can't fit; the job pauses instead of failing. */
class SpaceStop extends Error {}

/** Composition joins panel streams as it goes when there are several scenes: one stage for the estimate. */
function liveStages(stages: { stage: StageId; mid: number }[], multiScene: boolean): { stage: StageId; mid: number }[] {
  if (!multiScene) return stages
  const assemble = stages.find((s) => s.stage === 'assemble')?.mid ?? 0
  return stages.filter((s) => s.stage !== 'assemble').map((s) => (s.stage === 'compose' ? { ...s, mid: s.mid + assemble } : s))
}

const MONITOR_MS = 3000

/** The render whose intermediate files are in a private folder (see `runRender`), while it runs. */
let privateRun: string | null = null

/**
 * An export reading protected content (protected Library items, or a project with its own password)
 * makes its clips, scene composites, panel streams, sound and text images in a restricted folder of
 * its own instead of the shared render cache and work folder. The folder lives only while this run
 * does: it's removed when the job finishes, fails, is paused or cancelled, or is stopped by a lock, and
 * a restart removes what a crash or quit left. Resuming makes those files again.
 */
async function runRender(job: RenderJob, signal: AbortSignal): Promise<void> {
  if (!readsProtected(job)) return renderJobBatches(job, signal)
  const dir = await privateJobDir()
  privateRun = job.id
  try {
    await renderJobBatches(job, signal, dir)
  } finally {
    privateRun = null
    // FFmpeg processes just stopped may still hold files for a moment.
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
  }
}

/** The JPEG 2000 master options of an export request, as render options (nothing when it has none). */
function j2kOf(request: RenderJob['export']): { j2k?: NonNullable<NonNullable<RenderJob['export']>['j2k']> } {
  return request?.j2k ? { j2k: request.j2k } : {}
}

/** Review-copy burn-in from the export request (nothing when off / omitted). */
function burnInOf(request: RenderJob['export']): { burnIn?: NonNullable<NonNullable<RenderJob['export']>['burnIn']> } {
  return request?.burnIn ? { burnIn: request.burnIn } : {}
}

/** Throws when unexpected inputs are locked or missing (same messages as before extraction). */
function assertRenderInputsReadable(job: RenderJob, unexpected: string[]): void {
  const locked = unexpected.filter(isProtectedPath).length
  if (locked) throw new Error(lockedProtectedInputsMessage(locked))
  if (unexpected.length) throw new Error(unexpectedInputsMessage(unexpected.length, path.basename(unexpected[0])))
}

/**
 * Reconcile a batch before renderBatch: keep finished outputs, re-check parts/versions, or mark done when only naming was left.
 * Returns skip-done (continue loop), stop-job (return from pump), or the versions-resume fields to run.
 */
async function reconcileRenderBatch(
  b: RenderBatch,
  job: RenderJob,
  signal: AbortSignal
): Promise<'skip-done' | 'stop-job' | { versionsLeft: NonNullable<ReturnType<typeof versionsResume>['left']>; skipMain: boolean }> {
  if (b.status === 'done' && b.out && batchOutputs(b).every((o) => existsSync(o) || inLibrary(job, o))) return 'skip-done'
  if (job.status !== 'running') return 'stop-job'
  // Finished parts are checked again (still there, every frame) before they are kept; any other part is made again.
  if (b.parts) {
    for (const p of b.parts) {
      if (p.status === 'done' && (await videoFrames(p.out, signal)) !== p.f1 - p.f0) p.status = 'pending'
    }
  }
  // A finished main file or version that is gone is made again.
  if (b.mainDone && b.out && !existsSync(b.out) && !inLibrary(job, b.out)) b.mainDone = false
  for (const v of b.versions ?? []) if (v.status === 'done' && !existsSync(v.out) && !inLibrary(job, v.out)) v.status = 'pending'
  /** Versions this run makes (3514nbb): the unfinished ones; a finished main file is not made again. */
  const { left: versionsLeft, skipMain, finished: versionsFinished } = versionsResume(b)
  if (versionsFinished) {
    // Stopped right after its last version was named: nothing is left to make.
    b.status = 'done'
    await updateWipeIndex({ addOutputs: batchOutputs(b), outputDir: job.outputDir })
    changed()
    return 'skip-done'
  }
  return { versionsLeft, skipMain }
}

/** Project for one batch (panel crop when the batch is a panel). */
function projectForBatch(project: Project, b: RenderBatch): Project {
  return b.panel ? panelProject(project, b.panel) : project
}

/** Optional multi-version hooks for renderBatch (empty object when nothing left). */
function versionRenderHooks(
  b: RenderBatch,
  job: RenderJob,
  versionsLeft: NonNullable<ReturnType<typeof versionsResume>['left']>,
  skipMain: boolean
): {
  versions?: { out: string; variant: (typeof versionsLeft)[number]['variant'] }[]
  skipMain?: boolean
  onMain?: () => Promise<void>
  onVersion?: (i: number) => Promise<void>
} {
  if (!versionsLeft.length) return {}
  return {
    versions: versionsLeft.map((v) => ({ out: v.out, variant: v.variant })),
    skipMain,
    onMain: async () => {
      b.mainDone = true
      await updateWipeIndex({ addOutputs: [b.out!], outputDir: job.outputDir })
      changed()
    },
    onVersion: async (i: number) => {
      versionsLeft[i].status = 'done'
      // Recorded at once, like a part: a crash later never loses track of a finished version.
      await updateWipeIndex({ addOutputs: [versionsLeft[i].out], outputDir: job.outputDir })
      changed()
    }
  }
}

/** Catch path for one batch: SpaceStop pauses and returns; abort/fail rethrows after updating status. */
function applyRenderBatchFailure(err: unknown, b: RenderBatch, job: RenderJob, signal: AbortSignal): 'paused-return' | 'rethrow' {
  if (err instanceof SpaceStop) {
    b.status = 'pending'
    job.status = 'paused'
    job.spacePaused = true
    job.error = err.message
    return 'paused-return'
  }
  if (signal.aborted) {
    b.status = 'pending'
    return 'rethrow'
  }
  b.status = 'failed'
  b.error = (err as Error).message.slice(0, 500)
  return 'rethrow'
}

/** Cached segments are plain video: none are kept from encrypted app data or protected Library items. */
async function finalizeRenderCaches(job: RenderJob): Promise<void> {
  if (isEncrypted() || readsProtected(job)) await clearRenderCache()
  else await pruneRenderCache()
}

async function renderJobBatches(job: RenderJob, signal: AbortSignal, privateDir?: string): Promise<void> {
  const begun = Date.now()
  const check = await checkInputs(job.project, signal)
  const unexpected = [...check.missing, ...check.corrupt].filter((p) => !job.skippedInputs.includes(p))
  assertRenderInputsReadable(job, unexpected)
  const started = Date.now()
  const count = job.batches.length
  // Overlay files the user chose to skip are left out of the picture.
  const bad = new Set([...check.missing, ...check.corrupt])
  const project = projectMarkingBadOverlays(job.project, bad)
  const plan = (): Budget => job.plan ?? legacyPlan()
  // Checking thousands of inputs takes a while; that alone isn't a resume.
  const resumed = renderJobWasResumed(job.batches, job.startedAt, begun)
  job.spacePaused = undefined
  let pausedMs = 0
  let lastEta: number | null = null
  let lastEtaAt = Date.now()
  let etaNote: string | undefined = resumed ? 'Resumed: work finished earlier is reused, so the remaining time was estimated again.' : undefined
  /** Later videos' estimates scale with how an encoder switch changed this one's. */
  let laterScale = 1
  for (const b of job.batches) {
    const prep = await reconcileRenderBatch(b, job, signal)
    if (prep === 'skip-done') continue
    if (prep === 'stop-job') return
    const { versionsLeft, skipMain } = prep
    b.status = 'running'
    b.out ??= path.join(job.outputDir, outputName(b.index, count, new Date(job.createdAt), exportOutputExt(formatOf(job.project.render), job.export)))
    changed()
    const name = batchRunLabel(b)
    const bi = job.batches.indexOf(b)
    let workload: BatchWorkload | null = null
    let stages: { stage: StageId; mid: number }[] | null = job.estimate?.batches[bi]?.stages ?? null
    let phase: StageId | undefined
    let phaseStart = Date.now()
    let phasePaused = 0
    const batchStart = Date.now()
    const pausedAtStart = pausedMs
    /** Several clip workers wait at once while paused: the pause is counted once, from the first to the last. */
    let pauseWaiters = 0
    let pauseFrom = 0
    const pausedByPhase: Partial<Record<StageId, number>> = {}
    const dirs = [path.dirname(b.out), workRoot(), renderCacheDir()]
    const freeStart: Record<string, number | null> = {}
    const freeLow: Record<string, number | null> = {}

    // Drives are checked every few seconds; when one gets critically low, nothing new is started.
    const stopForSpace = (drive: string, free: number): void => {
      if (job.spacePaused || job.status !== 'running') return
      job.spacePaused = true
      const mb = Math.round(free / 1e6)
      // Clips already being prepared keep writing; below half the threshold they are stopped too.
      // A private run (protected content) always stops: its files are removed and made again on resume.
      const safe = spacePauseIsSafe(privateDir, phase, free)
      job.error = spacePauseErrorMessage({ privateDir, safe, drive, freeMb: mb })
      job.status = 'paused'
      // Preparing clips pauses between clips; composing and encoding can't pause, so that step stops and restarts later from the cache.
      if (!safe && running?.id === job.id) running.abort.abort()
      changed()
    }
    let checking = false
    const monitor = setInterval(() => {
      if (checking) return
      checking = true
      void Promise.all(dirs.map((d) => driveOf(d)))
        .then((drives) => {
          for (const d of drives) {
            if (d.free === null) continue
            freeLow[d.name] = Math.min(freeLow[d.name] ?? Infinity, d.free)
            if (d.free < CRITICAL_FREE) stopForSpace(d.name, d.free)
          }
        })
        .catch(() => {})
        .finally(() => (checking = false))
    }, MONITOR_MS)

    try {
      await renderBatch(projectForBatch(project, b), b.index, b.out, {
        signal,
        signatures: check.signatures,
        colors: check.colors,
        plan: plan(),
        range: exportRange(job.export),
        ...j2kOf(job.export),
        ...burnInOf(job.export),
        privateDir,
        sealed: sealedFor(job),
        parts: b.parts?.map((p) => ({ f0: p.f0, f1: p.f1, out: p.out, done: p.status === 'done' })),
        onPart: async (i) => {
          const p = b.parts![i]
          p.status = 'done'
          // Recorded at once, so a crash later in the export never loses track of a finished part.
          await updateWipeIndex({ addOutputs: [p.out], outputDir: job.outputDir })
          changed()
        },
        ...versionRenderHooks(b, job, versionsLeft, skipMain),
        beforeStart: async (w) => {
          workload = w
          for (const d of await Promise.all(dirs.map((x) => driveOf(x)))) {
            freeStart[d.name] = d.free
            freeLow[d.name] = d.free
          }
          // Checked right before the work starts, with what is actually cached now.
          const problem = await spaceProblem([await workloadSpace(w, sampleRef(project))], path.dirname(b.out!))
          if (problem) throw new SpaceStop(`Paused before ${count > 1 ? name : 'starting'}: ${problem} Free up space or choose another output folder, then resume.`)
          const t = await workloadTime(w, plan(), sampleRef(project))
          stages = liveStages(t.stages.map((s) => ({ stage: s.stage, mid: s.mid })), w.multiScene)
          lastEta = null
        },
        onStats: (st) => {
          // Time spent paused isn't work: taken off the stage it happened in before learning from it.
          const ms = { ...st.ms }
          for (const [k, v] of Object.entries(pausedByPhase) as [StageId, number][]) if (ms[k] !== undefined) ms[k] = Math.max(0, ms[k]! - v)
          void recordStats({ ...st, ms }, plan())
          const m: JobMeasurement = {
            batch: bi,
            ms,
            totalMs: Date.now() - batchStart - (pausedMs - pausedAtStart),
            outputBytes: st.outputBytes,
            segmentBytes: st.segmentBytes,
            compositeBytes: st.compositeBytes,
            workBytes: st.workBytes,
            freeStart: { ...freeStart },
            freeLow: { ...freeLow }
          }
          job.measured = [...(job.measured ?? []).filter((x) => x.batch !== bi), m].slice(-50)
        },
        onFinalEncoder: (label) => {
          job.finalEncoder = label
          changed()
        },
        onFallback: (_stage, from, reason) => applyFallback(job, from, reason),
        onCpuRetry: (stage, from) => {
          const w = workload
          if (!w) return
          // The stage starts over: its speed so far was the failed encoder's.
          phaseStart = Date.now()
          phasePaused = 0
          // Estimate again with the CPU doing the stage that failed.
          const cpu: BatchWorkload = stage === 'segments' ? { ...w, segEncoder: 'x264' } : { ...w, finalEncoder: 'x264' }
          const old = stages ? stages.reduce((n, s) => n + s.mid, 0) : 0
          void workloadTime(cpu, plan(), sampleRef(project)).then((t) => {
            stages = liveStages(t.stages.map((s) => ({ stage: s.stage, mid: s.mid })), w.multiScene)
            const now = stages.reduce((n, s) => n + s.mid, 0)
            if (old > 0) laterScale = laterScaleFromEta(old, now)
            lastEta = null
            etaNote = cpuRetryEtaNote(stage, encoderLabel(from))
          })
        },
        onWarning: (text) => {
          const label = count > 1 ? `${name}: ${text}` : text
          job.warnings = [...(job.warnings ?? []).filter((w) => w !== label), label].slice(-10)
          changed()
        },
        waitIfPaused: async () => {
          if (job.status !== 'paused' || signal.aborted) return
          if (pauseWaiters++ === 0) pauseFrom = Date.now()
          try {
            while (job.status === 'paused' && !signal.aborted) await new Promise((r) => setTimeout(r, 300))
          } finally {
            if (--pauseWaiters === 0) {
              const d = Date.now() - pauseFrom
              pausedMs += d
              phasePaused += d
              if (phase) pausedByPhase[phase] = (pausedByPhase[phase] ?? 0) + d
            }
          }
        },
        onProgress: (p) => {
          const now = Date.now()
          if (p.phase !== phase) {
            phase = p.phase
            phaseStart = now
            phasePaused = 0
          }
          const phaseElapsed = Math.max(0, (now - phaseStart - phasePaused) / 1000)
          const doneBefore = job.batches.filter((x) => x.status === 'done').length
          const fraction = (doneBefore + p.local) / count
          const elapsed = (now - started - pausedMs) / 1000
          let raw: number | null = null
          if (stages && p.phase) {
            const later =
              job.batches.slice(bi + 1).reduce((n, x, k) => n + (x.status === 'done' ? 0 : (job.estimate?.batches[bi + 1 + k]?.time.mid ?? 0)), 0) +
              // Versions still to make after this one's main file (their rows follow it).
              estimateRows(job, bi)
                .slice(1)
                .reduce((n, e, k) => n + (b.versions?.[k]?.status === 'done' ? 0 : e.time.mid), 0)
            raw = remainingSeconds(stages, p.phase, p.phaseFraction ?? 0, phaseElapsed) + later * laterScale
          } else if (fraction >= 0.05) raw = (elapsed / fraction) * (1 - fraction)
          const eta = raw === null ? null : smooth(lastEta, raw, (now - lastEtaAt) / 1000)
          lastEta = eta
          lastEtaAt = now
          const { local: _local, ...rest } = p
          renderProgress.set(job.id, {
            ...rest,
            batchIndex: bi,
            batchCount: count,
            fraction,
            elapsed,
            eta,
            paused: job.status === 'paused',
            phaseElapsed,
            finishAt: eta !== null ? now + eta * 1000 : null,
            etaNote
          })
          notify()
        }
      })
      b.status = 'done'
      await updateWipeIndex({ addOutputs: batchOutputs(b), outputDir: job.outputDir })
    } catch (err) {
      if (applyRenderBatchFailure(err, b, job, signal) === 'paused-return') return
      throw err
    } finally {
      clearInterval(monitor)
      changed()
    }
  }
  await finalizeRenderCaches(job)
}

const readsProtected = (job: Job): boolean => job.type === 'render' && readsProtectedContent(job.project, job.protectedBy)

const LOCK_PAUSE = 'Paused: a protected folder this job reads or saves into was locked. Unlock it in the Library, then resume.'
const LOCKED_INPUT = 'A protected folder this job reads is locked. Unlock it in the Library, then resume.'
const LOCKED_OUTPUT = 'The protected Library folder this job saves into is locked. Unlock it in the Library, then resume.'
const PROJECT_LOCK_PAUSE = 'Paused: the project this job exports was locked. Open and unlock it, then resume.'
const PROJECT_LOCKED = 'The project this job exports has its own password and is locked. Open and unlock it, then resume.'
/** A render's cached clips came from protected items; cleared as soon as no job is running. */
let clearCacheWhenIdle = false

/** The protected Library items (`mmlib:` references) a job still has to read. */
function protectedInputs(job: Job): string[] {
  if (job.type === 'convert') return job.units.filter((u) => u.status === 'pending' || u.status === 'running').map((u) => u.src).filter(isProtectedPath)
  if (job.type === 'split') return isProtectedPath(job.source.path) ? [job.source.path] : []
  return [...new Set(JSON.stringify(job.project).match(/mmlib:[0-9a-f-]{36}(?:\.[a-z0-9]{1,8})?/gi) ?? [])]
}

/** Why the job can't run now: its project's password or a protected folder it reads is locked. */
async function lockedReason(job: Job): Promise<string | null> {
  if (job.type === 'render' && job.sealed) return PROJECT_LOCKED
  for (const p of protectedInputs(job)) if (!(await mediaStat(p))) return LOCKED_INPUT
  if (job.library?.domain && !keyring.isUnlocked(job.library.domain, 'area')) return LOCKED_OUTPUT
  return null
}

/**
 * Before a project's key is dropped: its unfinished exports pause (the running one is stopped and
 * awaited), and every job of that project keeps only the sealed copy in memory.
 */
export async function closeProjectJobs(domain: string): Promise<void> {
  const mine = jobs.filter((j): j is RenderJob => j.type === 'render' && j.protectedBy === domain && !j.sealed)
  if (!mine.length) return
  for (const j of mine) {
    if (j.status === 'running' || j.status === 'queued' || j.status === 'paused') {
      j.status = 'paused'
      j.lockPaused = true
      j.error = PROJECT_LOCK_PAUSE
    }
  }
  changed()
  const r = running
  if (r && mine.some((j) => j.id === r.id)) {
    r.abort.abort()
    await r.done
  }
  for (const j of mine) {
    const d = forDisk(j) as RenderJob
    j.project = d.project
    j.skippedInputs = []
    if (d.sealed) j.sealed = d.sealed
  }
  changed()
  if (running) clearCacheWhenIdle = true
  else await clearRenderCache()
}

/** The project was unlocked: its jobs get their project back and wait for the user to resume them. */
export function openProjectJobs(domain: string): void {
  let any = false
  for (const j of jobs) if (j.type === 'render' && j.protectedBy === domain && j.sealed) any = openSealed(j) || any
  if (any) changed()
}

/**
 * A project just got its own password: earlier exports of the same saved file are saved sealed from
 * now on, and the render cache (which may hold its earlier intermediates) is emptied.
 */
export async function protectProjectJobs(domain: string, file: string | null): Promise<void> {
  const same = (p: string | undefined): boolean => !!file && !!p && path.resolve(p).toLowerCase() === path.resolve(file).toLowerCase()
  const mine = jobs.filter((j): j is RenderJob => j.type === 'render' && !j.protectedBy && same(j.projectFile))
  for (const j of mine) j.protectedBy = domain
  if (mine.length) changed()
  if (running) clearCacheWhenIdle = true
  else await clearRenderCache()
}

/** The project's password was removed: its jobs are saved like any other from now on. */
export function unprotectProjectJobs(domain: string): void {
  let any = false
  for (const j of jobs) {
    if (j.type !== 'render' || j.protectedBy !== domain) continue
    if (!openSealed(j)) continue
    delete j.protectedBy
    any = true
  }
  if (any) changed()
}

export const projectJobsActive = (domain: string): boolean =>
  jobs.some((j) => j.type === 'render' && j.protectedBy === domain && !j.sealed && (j.status === 'running' || j.status === 'queued' || j.status === 'paused'))

/** An unprotected export queued before Library destinations existed (no choice recorded). */
export const isLegacyExport = (id: string): boolean => jobs.some((j) => j.id === id && j.type === 'render' && !j.protectedBy && j.library === undefined)

/**
 * Pauses unfinished jobs that read any of these Library items (their folder is being locked). The
 * running one is stopped at once and this resolves when its processes have ended, so no job keeps
 * reading a decrypted copy. They resume only after the folder is unlocked again.
 */
export async function pauseJobsReading(assetIds: Set<string>, domains: Set<string> = new Set()): Promise<void> {
  // Jobs saving into the area too: their outputs wait in its staging, which the lock removes.
  const reads = (j: Job): boolean => protectedInputs(j).some((p) => assetIds.has(protectedId(p) ?? '')) || (!!j.library?.domain && domains.has(j.library.domain))
  for (const e of external) e.lockDomains(domains)
  const hit = jobs.filter((j) => (j.status === 'running' || j.status === 'queued' || j.status === 'paused') && reads(j))
  if (!hit.length) return
  for (const j of hit) {
    j.status = 'paused'
    j.lockPaused = true
    j.error = LOCK_PAUSE
  }
  changed()
  const r = running
  if (r && hit.some((j) => j.id === r.id)) {
    r.abort.abort()
    await r.done
  }
  if (hit.some((j) => j.type === 'render')) {
    if (running) clearCacheWhenIdle = true
    else await clearRenderCache()
  }
}

export const lockPausedCount = (): number => jobs.filter((j) => j.status === 'paused' && j.lockPaused).length + external.reduce((n, e) => n + e.lockPaused(), 0)

/** A render is running, about to, or paused part-way; its cached segments must stay put. */
export function renderActive(): boolean {
  return jobs.some(
    (j) => j.type === 'render' && (j.status === 'running' || j.status === 'queued' || (j.status === 'paused' && j.batches.some((b) => b.status !== 'done')))
  )
}

/** Called after unlock: loads jobs if needed and continues the queue. */
export async function resumeQueue(): Promise<void> {
  await loadJobs()
  void pump()
}

export async function saveJobsNow(): Promise<void> {
  clearTimeout(saveTimer)
  saveTimer = undefined
  if (unindexed.length) await updateWipeIndex({ addOutputs: unindexed.splice(0) })
  await save()
}
