/**
 * Image Studio photo merges (IMG-merges / IM-10). Registers on the **existing** job queue via
 * `registerExternalJobs` — never a second runner. Outputs are NEW files; sources untouched.
 * Protected sources are refused for plain-file output (same rule as Image Studio export).
 */
import { randomUUID } from 'node:crypto'
import { access, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Sharp } from 'sharp'
import type { JobSummary } from '../shared/jobs'
import { isProtectedPath } from '../shared/library'
import { checkImageExportTarget, isImageStudioStill, type ImageExportFormat } from '../shared/imageStudio'
import { cleanImageMergeRequest, imageMergeModeInfo, type ImageMergeMode } from '../shared/imageMerges'
import { loadRgbaFrames, runImageMerge } from './imageMergeOps'

interface ExternalJobsHooks {
  list: () => JobSummary[]
  pause: (id: string) => boolean
  resume: (id: string) => boolean
  cancel: (id: string) => boolean
  retry: (id: string) => boolean
  remove: (ids: string[]) => number
  archive: (ids: string[], on: boolean) => number
  finishedIds: () => string[]
  lockDomains: (domains: Set<string>) => void
  lockPaused: () => number
}

export interface ImageMergeJob {
  id: string
  title: string
  status: JobSummary['status']
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  done: number
  total: number
  failed: number
  skipped: number
  mode: ImageMergeMode
  sources: string[]
  dest: string
  format: ImageExportFormat
  output?: string
  abort?: AbortController
  pauseGate?: { paused: boolean }
  tmp?: string
}

const jobs: ImageMergeJob[] = []
let notify: () => void = () => {}
let registered = false
type StillOpener = (file: string) => Promise<Sharp>
let openImageFn: StillOpener = async (file) => (await import('./images')).openImage(file)

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)

function summarize(j: ImageMergeJob): JobSummary {
  return {
    id: j.id,
    type: 'image-merge',
    title: j.title,
    status: j.status,
    createdAt: j.createdAt,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    error: j.error,
    total: j.total,
    done: j.done,
    failed: j.failed,
    skipped: j.skipped,
    running: j.status === 'running' ? 1 : 0,
    eta: null,
    outputs: j.output ? [j.output] : [],
    stages: j.status === 'running' ? `Merging ${j.done}/${j.total}` : undefined
  }
}

export function initImageMerges(deps: {
  notifyJobs: () => void
  registerExternalJobs: (e: ExternalJobsHooks) => void
  openImage?: StillOpener
}): void {
  notify = deps.notifyJobs
  if (deps.openImage) openImageFn = deps.openImage
  if (registered) return
  registered = true
  deps.registerExternalJobs({
    list: () => jobs.map(summarize),
    pause: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || j.status !== 'running') return false
      j.status = 'paused'
      if (j.pauseGate) j.pauseGate.paused = true
      notify()
      return true
    },
    resume: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || j.status !== 'paused') return false
      j.status = 'running'
      if (j.pauseGate) j.pauseGate.paused = false
      notify()
      void pump(j)
      return true
    },
    cancel: (id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j || (j.status !== 'running' && j.status !== 'queued' && j.status !== 'paused')) return false
      j.abort?.abort()
      j.status = 'cancelled'
      j.finishedAt = Date.now()
      if (j.tmp) void rm(j.tmp, { force: true }).catch(() => undefined)
      notify()
      return true
    },
    retry: () => false,
    remove: (ids) => {
      const want = new Set(ids)
      const before = jobs.length
      for (let i = jobs.length - 1; i >= 0; i--) {
        const j = jobs[i]!
        if (want.has(j.id) && (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled')) jobs.splice(i, 1)
      }
      notify()
      return before - jobs.length
    },
    archive: () => 0,
    finishedIds: () => jobs.filter((j) => j.status === 'done' || j.status === 'failed' || j.status === 'cancelled').map((j) => j.id),
    lockDomains: () => {
      for (const j of jobs) {
        if (j.status === 'running' || j.status === 'queued' || j.status === 'paused') {
          j.abort?.abort()
          j.status = 'cancelled'
          j.finishedAt = Date.now()
          if (j.tmp) void rm(j.tmp, { force: true }).catch(() => undefined)
        }
      }
      notify()
    },
    lockPaused: () => 0
  })
}

const yieldTick = (): Promise<void> => new Promise((r) => setImmediate(r))

async function waitWhilePaused(j: ImageMergeJob): Promise<boolean> {
  while (j.pauseGate?.paused) {
    if (j.abort?.signal.aborted) return false
    await yieldTick()
  }
  return !j.abort?.signal.aborted
}

async function writeResult(frame: { width: number; height: number; data: Buffer }, dest: string, format: ImageExportFormat, tmp: string): Promise<void> {
  await mkdir(path.dirname(dest), { recursive: true })
  let img = sharp(frame.data, { raw: { width: frame.width, height: frame.height, channels: 4 } })
  if (format === 'png') await img.png().toFile(tmp)
  else if (format === 'webp') await img.webp({ quality: 90 }).toFile(tmp)
  else await img.flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toFile(tmp)
  await rename(tmp, dest)
}

async function pump(j: ImageMergeJob): Promise<void> {
  if (j.status !== 'running' && j.status !== 'queued') return
  j.status = 'running'
  j.startedAt ??= Date.now()
  notify()
  const tmp = `${j.dest}.part`
  j.tmp = tmp
  try {
    if (!(await waitWhilePaused(j))) throw new Error('cancelled')
    j.done = 1
    notify()
    const frames = await loadRgbaFrames(j.sources, openImageFn, j.abort?.signal)
    if (!(await waitWhilePaused(j))) throw new Error('cancelled')
    j.done = 2
    notify()
    const merged = await runImageMerge(j.mode, frames, j.abort?.signal)
    if (j.abort?.signal.aborted) throw new Error('cancelled')
    if (!(await waitWhilePaused(j))) throw new Error('cancelled')
    j.done = 3
    notify()
    if (await exists(j.dest)) throw new Error('A file with that name already exists. Choose another name; nothing is overwritten.')
    await writeResult(merged, j.dest, j.format, tmp)
    j.tmp = undefined
    j.output = j.dest
    j.done = j.total
    j.status = 'done'
    j.finishedAt = Date.now()
    notify()
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => undefined)
    j.tmp = undefined
    if (j.abort?.signal.aborted || (e instanceof Error && e.message === 'cancelled')) {
      j.status = 'cancelled'
    } else {
      j.status = 'failed'
      j.failed = 1
      j.error = e instanceof Error ? e.message : 'The merge could not be completed.'
    }
    j.finishedAt = Date.now()
    notify()
  }
}

export type EnqueueImageMergeResult =
  | { ok: true; id: string; dest: string }
  | { ok: false; reason: string }

export function enqueueImageMerge(raw: unknown): EnqueueImageMergeResult {
  const cleaned = cleanImageMergeRequest(raw)
  if (!cleaned.ok) return cleaned
  const { mode, sources, dest, format } = cleaned.value
  for (const s of sources) {
    if (!isImageStudioStill(s)) return { ok: false, reason: 'Every source must be a picture Image Studio can open.' }
    if (isProtectedPath(s)) {
      return { ok: false, reason: 'Pictures in a protected area are not merged to a plain file here.' }
    }
  }
  if (isProtectedPath(dest)) {
    return { ok: false, reason: 'Choose a destination outside a protected area for this merge.' }
  }
  const target = checkImageExportTarget(sources[0]!, dest, format)
  if (!target.ok) return target
  // Dest must not equal any source.
  const norm = (p: string): string => p.replace(/\//g, '\\').toLowerCase()
  if (sources.some((s) => norm(s) === norm(dest))) {
    return { ok: false, reason: 'The original pictures are never overwritten. Choose a different file name.' }
  }
  const info = imageMergeModeInfo(mode)!
  const job: ImageMergeJob = {
    id: randomUUID(),
    title: `${info.label} · ${sources.length} pictures`,
    status: 'queued',
    createdAt: Date.now(),
    done: 0,
    total: 4,
    failed: 0,
    skipped: 0,
    mode,
    sources,
    dest,
    format,
    abort: new AbortController(),
    pauseGate: { paused: false }
  }
  jobs.push(job)
  notify()
  void pump(job)
  return { ok: true, id: job.id, dest }
}

export function listImageMergeJobs(): JobSummary[] {
  return jobs.map(summarize)
}

export function resetImageMergesForTests(): void {
  jobs.length = 0
}

export function setImageMergeOpenerForTests(fn: StillOpener | null): void {
  openImageFn = fn ?? (async (file) => (await import('./images')).openImage(file))
}
